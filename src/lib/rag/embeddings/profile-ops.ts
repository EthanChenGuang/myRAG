import { rpcRows, type RpcError } from '../backend/supabase-rpc';
import { loadRagConfig, type BgeM3Serving } from '../config';
import { getRagDeps } from '../deps';
import { embeddingProfileDeclaration } from './catalog';
import { createReembedWriter } from '../ingest/writer';
import { kickVectorSync } from '../sync/kick';
import { getActiveChunkingProfiles, type ActiveChunkingProfiles } from '../chunking/active';
import type { SimilarityFloorStatusSchema } from '@/lib/rag-eval/contracts.generated';
import type { z } from 'zod/v3';
import type { EmbeddingProfile, StartupVerdict } from './active-profile';
import {
  LEGACY_PROFILE,
  ProfileUnavailableError,
  getStartupVerdict,
  isEmbeddingProfilesEnabled,
  listEmbeddingProfiles,
  refreshAfterOperation,
  requireRegistryClient,
} from './active-profile';

export interface ProfileRefusal {
  ok: false;
  /** The gate's own prefix and code, for example `activation_refused: incomplete`. */
  reason: string;
  /** The full message the SQL function raised. */
  detail: string;
  /** Only on an external readiness refusal (Phase 7 D-06): the code without the backend. */
  code?: 'external_not_ready';
  /** Only on an external readiness refusal: the enabled backend whose index is not ready. */
  backend?: ExternalBackend;
}

export type ExternalBackend = 'qdrant' | 'weaviate';

export interface EmbeddingProfileStatus {
  switch: 'off' | 'on';
  /** The profile queries use right now: the legacy profile while the switch is off. */
  active: EmbeddingProfile;
  profiles: EmbeddingProfile[];
  startup: StartupVerdict;
}

export interface EmbeddingProfileListFacts {
  /** The languages the profile's model declares in the catalog; empty for a model outside the catalog (D-07). */
  supportedLanguages: string[];
  /** Only on a BGE-M3 profile: how it is served right now (D-26). */
  servingMode?: BgeM3Serving;
}

/** What the admin list adds per profile (D-50): declared languages, and for BGE-M3 the configured serving mode. */
export function embeddingProfileListFacts(profiles: readonly EmbeddingProfile[]): Map<string, EmbeddingProfileListFacts> {
  let serving: BgeM3Serving | undefined;
  const facts = new Map<string, EmbeddingProfileListFacts>();
  for (const profile of profiles) {
    const entry: EmbeddingProfileListFacts = { supportedLanguages: embeddingProfileDeclaration(profile).supportedLanguages };
    if (profile.provider === 'bge-m3') {
      serving ??= loadRagConfig(getRagDeps().ragEnv()).bgeM3Serving;
      entry.servingMode = serving;
    }
    facts.set(profile.id, entry);
  }
  return facts;
}

/** How many current ready chunks hold a vector of a profile. The legacy column is counted by the gate itself, not here. */
export type ProfileCompleteness =
  | { state: 'measured'; chunks: number; missing: number; percent: number }
  | { state: 'legacy_column' }
  | { state: 'unavailable' };

export type ActivateResult = { ok: true; activated: string; previous: string | null } | ProfileRefusal;
export type RollbackResult = { ok: true; restored: string; rolledBack: string } | ProfileRefusal;
export type SetStatusResult = { ok: true; profileId: string; status: string } | ProfileRefusal;
export type RecordEvidenceResult = { ok: true; profileId: string } | ProfileRefusal;
export type RecordFloorResult =
  | {
      ok: true;
      profileId: string;
      contextThresholdCalibrated: number;
      contextThresholdTranslatedCalibrated: number | null;
      calibrationId: string;
    }
  | ProfileRefusal;
export type RollbackFloorResult = { ok: true; profileId: string; restoredCalibrationId: string | null } | ProfileRefusal;
export type SimilarityFloorStatus = z.infer<typeof SimilarityFloorStatusSchema>;
export type SimilarityFloorStatusProfile = SimilarityFloorStatus['profiles'][number];
export type ChunkingChanged = SimilarityFloorStatus['chunking_changed'];

const REFUSAL = /^((?:activation|rollback|profile_status|evidence|binding|floor)_refused): ([a-z_]+)/;

const EXTERNAL_NOT_READY = /^external_not_ready:(qdrant|weaviate)(?![a-z_])/;

function refusalFrom(error: RpcError, pattern: RegExp): ProfileRefusal | null {
  const external = EXTERNAL_NOT_READY.exec(error.message);
  if (external) {
    const backend = external[1] as ExternalBackend;
    return { ok: false, reason: `external_not_ready:${backend}`, code: 'external_not_ready', backend, detail: error.message };
  }
  const match = pattern.exec(error.message);
  if (!match) return null;
  return { ok: false, reason: match[2] ? `${match[1]}: ${match[2]}` : (match[1] as string), detail: error.message };
}

function text(row: Record<string, unknown>, key: string): string | null {
  const value = row[key];
  return typeof value === 'string' ? value : null;
}

/**
 * Calls a registry function and returns every row: a refusal matching `pattern` (prefix in group 1, code in group 2) comes back as data,
 * anything else unexpected throws ProfileUnavailableError.
 */
export async function callGateRows(
  fn: string,
  args: Record<string, unknown>,
  pattern: RegExp = REFUSAL,
): Promise<{ refusal: ProfileRefusal } | { rows: Record<string, unknown>[] }> {
  const client = requireRegistryClient();
  let response;
  try {
    response = await client.rpc(fn, args);
  } catch {
    throw new ProfileUnavailableError('rpc_failed');
  }
  if (response.error) {
    const refusal = refusalFrom(response.error, pattern);
    if (refusal) return { refusal };
    throw new ProfileUnavailableError('rpc_failed', response.error.code ?? null);
  }
  return { rows: rpcRows(response.data).filter((row): row is Record<string, unknown> => typeof row === 'object' && row !== null) };
}

/** Calls a registry gate function: a named refusal comes back as data, anything else unexpected throws ProfileUnavailableError. */
export async function callGate(
  fn: string,
  args: Record<string, unknown>,
  pattern: RegExp = REFUSAL,
): Promise<{ refusal: ProfileRefusal } | { row: Record<string, unknown> }> {
  const outcome = await callGateRows(fn, args, pattern);
  if ('refusal' in outcome) return outcome;
  const row = outcome.rows[0] ?? null;
  if (!row) throw new ProfileUnavailableError('rpc_failed', 'empty_response');
  return { row };
}

/** The registry, the switch, the profile queries use right now and the startup verdict. Read fresh, never from the cache. */
export async function getEmbeddingProfileStatus(): Promise<EmbeddingProfileStatus> {
  const enabled = isEmbeddingProfilesEnabled();
  const profiles = await listEmbeddingProfiles();
  const active = enabled ? profiles.find((profile) => profile.status === 'active') : LEGACY_PROFILE;
  if (!active) throw new ProfileUnavailableError('no_active_profile');
  return { switch: enabled ? 'on' : 'off', active, profiles, startup: getStartupVerdict() };
}

/** Flips the pointer through the gate. A refusal comes back with the gate's own reason; success refreshes the cached pointer. */
export async function activateEmbeddingProfile(target: string, actor: string): Promise<ActivateResult> {
  const outcome = await callGate('rag_activate_embedding_profile', { p_target: target, p_actor: actor });
  if ('refusal' in outcome) return outcome.refusal;
  const activated = text(outcome.row, 'activated_profile');
  if (!activated) throw new ProfileUnavailableError('rpc_failed', 'malformed_response');
  await refreshAfterOperation();
  kickVectorSync();
  return { ok: true, activated, previous: text(outcome.row, 'previous_profile') };
}

/** Restores the previous profile when it is still complete. */
export async function rollbackEmbeddingProfile(actor: string): Promise<RollbackResult> {
  const outcome = await callGate('rag_rollback_embedding_profile', { p_actor: actor });
  if ('refusal' in outcome) return outcome.refusal;
  const restored = text(outcome.row, 'restored_profile');
  const rolledBack = text(outcome.row, 'rolled_back_profile');
  if (!restored || !rolledBack) throw new ProfileUnavailableError('rpc_failed', 'malformed_response');
  await refreshAfterOperation();
  return { ok: true, restored, rolledBack };
}

/** Stores eval evidence on a target profile through the service-role SQL recorder. */
export async function recordEmbeddingEvalEvidence(
  profileId: string,
  evidence: Record<string, unknown>,
  actor: string,
): Promise<RecordEvidenceResult> {
  const outcome = await callGate('rag_record_eval_evidence', {
    p_profile_id: profileId,
    p_evidence: evidence,
    p_actor: actor,
  });
  if ('refusal' in outcome) return outcome.refusal;
  const id = text(outcome.row, 'profile_id') ?? profileId;
  await refreshAfterOperation();
  return { ok: true, profileId: id };
}

/** Records a calibrated similarity floor on a serving profile through the service-role SQL gate (D-34). Nothing reads the value yet. */
export async function recordSimilarityFloor(profileId: string, evidence: Record<string, unknown>, actor: string): Promise<RecordFloorResult> {
  const outcome = await callGate('rag_record_similarity_floor', { p_profile_id: profileId, p_evidence: evidence, p_actor: actor });
  if ('refusal' in outcome) return outcome.refusal;
  const calibrated = numberOrNull(outcome.row.context_threshold_calibrated);
  const calibrationId = text(outcome.row, 'calibration_id');
  if (calibrated === null || !calibrationId) throw new ProfileUnavailableError('rpc_failed', 'malformed_response');
  await refreshAfterOperation();
  return {
    ok: true,
    profileId: text(outcome.row, 'profile_id') ?? profileId,
    contextThresholdCalibrated: calibrated,
    contextThresholdTranslatedCalibrated: numberOrNull(outcome.row.context_threshold_translated_calibrated),
    calibrationId,
  };
}

/** Restores the previous floor record of a profile, or removes the calibrated keys when there is none. */
export async function rollbackSimilarityFloor(profileId: string, actor: string): Promise<RollbackFloorResult> {
  const outcome = await callGate('rag_rollback_similarity_floor', { p_profile_id: profileId, p_actor: actor });
  if ('refusal' in outcome) return outcome.refusal;
  await refreshAfterOperation();
  return { ok: true, profileId: text(outcome.row, 'profile_id') ?? profileId, restoredCalibrationId: text(outcome.row, 'restored_calibration_id') };
}

function numberOrNull(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function isoOrNull(value: unknown): string | null {
  if (typeof value !== 'string' || value === '') return null;
  const at = new Date(value);
  return Number.isNaN(at.getTime()) ? null : at.toISOString();
}

function sameMap(left: Record<string, string>, right: Record<string, string>): boolean {
  const a = Object.keys(left).sort();
  const b = Object.keys(right).sort();
  return a.length === b.length && a.every((key, index) => key === b[index] && left[key] === right[key]);
}

/** `yes` when a record was fitted on other chunking profiles than the active ones, `no` when equal, `unknown` when either side is missing. */
export function chunkingChangedFor(fittedOn: unknown, current: ActiveChunkingProfiles | null): ChunkingChanged {
  const recorded = (fittedOn as { chunking_profiles?: unknown } | null)?.chunking_profiles;
  if (!current || !recorded || typeof recorded !== 'object') return 'unknown';
  return sameMap(recorded as Record<string, string>, current) ? 'no' : 'yes';
}

/**
 * Per profile, the uncalibrated and calibrated floor values and what the stored record was fitted on; the serving profile is the active
 * row with RAG_EMBEDDING_PROFILES on and the legacy row with it off. Validated against the generated SimilarityFloorStatus schema.
 */
export async function getSimilarityFloorStatus(): Promise<SimilarityFloorStatus> {
  const enabled = isEmbeddingProfilesEnabled();
  const outcome = await callGateRows('rag_similarity_floor_status', {});
  if ('refusal' in outcome) throw new ProfileUnavailableError('rpc_failed', 'malformed_response');
  let current: ActiveChunkingProfiles | null = null;
  try {
    current = await getActiveChunkingProfiles();
  } catch {
    current = null;
  }
  const profiles = outcome.rows.map((row) => ({
    id: row.id,
    model: row.model,
    dims: row.dims,
    status: row.status,
    storage: row.storage,
    context_threshold: numberOrNull(row.context_threshold),
    context_threshold_translated: numberOrNull(row.context_threshold_translated),
    context_threshold_calibrated: numberOrNull(row.context_threshold_calibrated),
    context_threshold_translated_calibrated: numberOrNull(row.context_threshold_translated_calibrated),
    calibration_id: text(row, 'calibration_id'),
    recorded_at: isoOrNull(row.recorded_at),
    recorded_by: text(row, 'recorded_by'),
    has_previous: row.has_previous === true,
    fitted_on: row.fitted_on ?? null,
    gate_spec_sha256: text(row, 'gate_spec_sha256'),
  }));
  const { SimilarityFloorStatusSchema: schema } = await import('@/lib/rag-eval/contracts.generated');
  const serving = enabled ? profiles.find((profile) => profile.status === 'active') : profiles.find((profile) => profile.id === LEGACY_PROFILE.id);
  const parsed = schema.safeParse({
    schema_version: 1,
    switch: enabled ? 'on' : 'off',
    serving: serving ? { id: serving.id, model: serving.model, dims: serving.dims, status: serving.status } : null,
    profiles,
    chunking_profiles: current,
    chunking_changed: serving ? chunkingChangedFor(serving.fitted_on, current) : 'unknown',
  });
  if (!parsed.success) throw new ProfileUnavailableError('rpc_failed', 'malformed_response');
  return parsed.data;
}

/** Moves a profile between available, backfilling and retired. Activation only goes through the gate. */
export async function setEmbeddingProfileStatus(profileId: string, status: string, actor: string): Promise<SetStatusResult> {
  const outcome = await callGate('rag_set_embedding_profile_status', { p_profile_id: profileId, p_status: status, p_actor: actor });
  if ('refusal' in outcome) return outcome.refusal;
  const id = text(outcome.row, 'profile_id');
  const next = text(outcome.row, 'profile_status');
  if (!id || !next) throw new ProfileUnavailableError('rpc_failed', 'malformed_response');
  await refreshAfterOperation();
  return { ok: true, profileId: id, status: next };
}

/**
 * Completeness per profile for operator views: current ready chunks with a vector of the profile's model and dims, over all current ready
 * chunks, through the re-embed count function. A profile whose count cannot be read is reported unavailable, never as complete.
 */
export async function getEmbeddingProfileCompleteness(
  profiles: EmbeddingProfile[],
  signal: AbortSignal = new AbortController().signal,
): Promise<Record<string, ProfileCompleteness>> {
  const writer = createReembedWriter({ db: requireRegistryClient(), signal });
  const out: Record<string, ProfileCompleteness> = {};
  for (const profile of profiles) {
    if (profile.storage === 'legacy_column') {
      out[profile.id] = { state: 'legacy_column' };
      continue;
    }
    try {
      const tenants = await writer.count(profile.id, null);
      const chunks = tenants.reduce((sum, tenant) => sum + tenant.chunks, 0);
      const missing = tenants.reduce((sum, tenant) => sum + tenant.chunksMissing, 0);
      out[profile.id] = { state: 'measured', chunks, missing, percent: chunks === 0 ? 100 : ((chunks - missing) * 100) / chunks };
    } catch {
      out[profile.id] = { state: 'unavailable' };
    }
  }
  return out;
}
