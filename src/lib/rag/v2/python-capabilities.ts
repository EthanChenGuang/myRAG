/**
 * Phase 8 PYR-04 (plan 08-24, D-35): which requests the Python runtime may serve. The committed declaration is
 * config/rag/python-runtime-capabilities.json (byte-equal sidecar copy); the check is pure and issues no network call.
 */
import rawCapabilities from '../../../../config/rag/python-runtime-capabilities.json';
import type { Profile } from '@/lib/rag/types';
import { PYTHON_CORE_UNSUPPORTED_CODES, stage1UnsupportedCode } from './python-core';
import { PYTHON_RANK_TS_CODES, type PythonRankDecision } from './stages/rank';
import type { SearchStagesInput } from './stages/search';

/** Profiles the production runtime never serves (D-35): recorded as runtime_unsupported, never as an error. */
export const PYTHON_RUNTIME_PROFILE_CODES = ['profile_voice', 'profile_media', 'profile_eval'] as const;
const PROFILE_CODE: Partial<Record<Profile, (typeof PYTHON_RUNTIME_PROFILE_CODES)[number]>> = {
  voice: 'profile_voice',
  media: 'profile_media',
  eval: 'profile_eval',
};

/** Every code the check can refuse with: the profile rule, the stage-1 search list, then the rank decline list. */
export const PYTHON_RUNTIME_UNSUPPORTED_CODES = [
  ...PYTHON_RUNTIME_PROFILE_CODES,
  ...PYTHON_CORE_UNSUPPORTED_CODES,
  ...PYTHON_RANK_TS_CODES,
] as const;

/** Features Python performs; each is gated by the file: a feature the request uses and the file does not declare supported is refused. */
export const PYTHON_RUNTIME_FEATURE_CODES = [
  'dense_search',
  'lexical_search',
  'lexical_bm25',
  'lexical_df_cluster',
  'query_variants',
  'variant_filters',
  'rerank_hosted',
  'refusal_floor_translated',
] as const;

export type PythonRuntimeFeatureCode = (typeof PYTHON_RUNTIME_FEATURE_CODES)[number];
export type PythonRuntimeUnsupportedCode = (typeof PYTHON_RUNTIME_UNSUPPORTED_CODES)[number] | PythonRuntimeFeatureCode;

export interface PythonRuntimeRequest {
  /** The effective search input, after the query stages. */
  search: SearchStagesInput;
  /** pythonRankPlan's decision for the same request. */
  rank: PythonRankDecision;
}

export type PythonRuntimeVerdict = { supported: true } | { supported: false; code: PythonRuntimeUnsupportedCode };

export class PythonCapabilitiesConfigError extends Error {
  constructor(message: string) {
    super(`[RAG Python Core] config/rag/python-runtime-capabilities.json is invalid: ${message}`);
    this.name = 'PythonCapabilitiesConfigError';
  }
}

export interface PythonRuntimeCapabilities {
  version: number;
  supported: readonly string[];
  unsupported: readonly string[];
}

function codeList(raw: Record<string, unknown>, key: 'supported' | 'unsupported'): string[] {
  const entries = raw[key];
  if (!Array.isArray(entries)) throw new PythonCapabilitiesConfigError(`${key} must be an array`);
  return entries.map((entry, index) => {
    const code = (entry as { code?: unknown } | null)?.code;
    const description = (entry as { description?: unknown } | null)?.description;
    if (typeof code !== 'string' || !/^[a-z][a-z0-9_]*$/.test(code) || typeof description !== 'string' || description.length === 0) {
      throw new PythonCapabilitiesConfigError(`${key}[${index}] needs a code and a description`);
    }
    return code;
  });
}

export function parsePythonRuntimeCapabilities(raw: unknown): PythonRuntimeCapabilities {
  if (raw === null || typeof raw !== 'object') throw new PythonCapabilitiesConfigError('not an object');
  const record = raw as Record<string, unknown>;
  const extra = Object.keys(record).filter((key) => !['version', 'supported', 'unsupported'].includes(key));
  if (extra.length > 0) throw new PythonCapabilitiesConfigError(`unknown keys ${extra.join(', ')}`);
  const version = record.version;
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) {
    throw new PythonCapabilitiesConfigError('version must be a positive integer');
  }
  const supported = codeList(record, 'supported');
  const unsupported = codeList(record, 'unsupported');
  const all = [...supported, ...unsupported];
  if (new Set(all).size !== all.length) throw new PythonCapabilitiesConfigError('a code is listed twice');
  return { version, supported, unsupported };
}

const CAPABILITIES = parsePythonRuntimeCapabilities(rawCapabilities);

export const PYTHON_RUNTIME_CAPABILITY_VERSION: number = CAPABILITIES.version;

export function pythonRuntimeCapabilities(): PythonRuntimeCapabilities {
  return CAPABILITIES;
}

/** Whether the request uses each Python feature; read only to gate it against the declared list. */
const FEATURE_USED: Record<PythonRuntimeFeatureCode, (request: PythonRuntimeRequest) => boolean> = {
  dense_search: () => true,
  lexical_search: ({ search }) => search.config.v2.lexicalSearch,
  lexical_bm25: ({ search }) => search.config.v2.lexicalSearch && search.config.v2.lexicalScoring.mode === 'bm25',
  lexical_df_cluster: ({ search }) => search.config.v2.lexicalSearch && search.config.v2.lexicalScoring.dfMode === 'cluster',
  query_variants: ({ search }) => (search.variants?.length ?? 1) > 1,
  variant_filters: ({ search }) => (search.variants ?? []).some((variant) => variant.filters !== undefined || variant.filterApplied === true),
  rerank_hosted: ({ rank }) => rank.kind === 'python' && rank.plan.wire.rerank.action === 'call',
  refusal_floor_translated: ({ rank }) => rank.kind === 'python' && rank.plan.translatedFloor,
};

/**
 * Deterministic and side-effect free: the first unsupported feature of the effective request, in this order: the profile rule, the
 * stage-1 search list, the rank decline code, then any used feature the file does not declare supported.
 */
export function pythonRuntimeSupports(
  request: PythonRuntimeRequest,
  capabilities: PythonRuntimeCapabilities = CAPABILITIES,
): PythonRuntimeVerdict {
  const profileCode = PROFILE_CODE[request.search.profile];
  if (profileCode !== undefined) return { supported: false, code: profileCode };
  const searchCode = stage1UnsupportedCode(request.search);
  if (searchCode !== null) return { supported: false, code: searchCode };
  if (request.rank.kind === 'ts') return { supported: false, code: request.rank.code };
  const supported = new Set(capabilities.supported);
  for (const feature of PYTHON_RUNTIME_FEATURE_CODES) {
    if (FEATURE_USED[feature](request) && !supported.has(feature)) return { supported: false, code: feature };
  }
  return { supported: true };
}
