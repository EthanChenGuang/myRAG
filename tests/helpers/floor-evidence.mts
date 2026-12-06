/** Neutral synthetic SimilarityFloorEvidence objects for the 04-48 tests: invented hashes and numbers only. */
export const LEGACY_PROFILE_ID = 'openai-3-small-1536';
export const LEGACY_MODEL = 'text-embedding-3-small';

const HEX = (digit: string): string => digit.repeat(64);

function rates(falseAnswer = 0.1): Record<string, number> {
  return {
    answerable_count: 40,
    no_answer_count: 20,
    false_refusal_rate: 0.05,
    false_refusal_rate_upper_bound: 0.12,
    false_answer_rate: falseAnswer,
    correct_refusal_rate: 1 - falseAnswer,
  };
}

function basis(threshold: number | null, kind: 'similarity' | 'floor_similarity' = 'similarity'): Record<string, unknown> {
  return {
    basis: kind,
    status: threshold === null ? 'insufficient_data' : 'calibrated',
    threshold,
    incumbent_threshold: 0.65,
    target_false_refusal: rates(),
    dev: rates(),
    holdout: rates(),
    incumbent_dev: rates(0.2),
    incumbent_holdout: rates(0.2),
    holdout_pass_limit: 0.15,
    excluded_no_similarity: 0,
  };
}

export interface FloorEvidenceOptions {
  profileId?: string;
  model?: string;
  dims?: number;
  value?: number;
  translated?: number | null;
  specDigit?: string;
  runId?: string;
  deploymentMode?: 'single-tenant' | 'multi-tenant';
}

export function floorEvidence(options: FloorEvidenceOptions = {}): Record<string, unknown> {
  const value = options.value ?? 0.42;
  const translated = options.translated ?? null;
  return {
    schema_version: 1,
    kind: 'similarity_floor',
    source: 'live',
    population: 'real',
    status: 'calibrated',
    profile: { id: options.profileId ?? LEGACY_PROFILE_ID, model: options.model ?? LEGACY_MODEL, dims: options.dims ?? 1536 },
    values: { context_threshold_calibrated: value, context_threshold_translated_calibrated: translated },
    text: basis(value),
    translated: translated === null ? null : basis(translated, 'floor_similarity'),
    translated_status: translated === null ? 'not_applicable' : 'recorded',
    served: { dev: rates(), holdout: rates(), incumbent_dev: rates(0.2), incumbent_holdout: rates(0.2) },
    cells: [
      {
        dimension: 'language',
        key: 'lang_a',
        split: 'dev',
        answerable_count: 10,
        no_answer_count: 5,
        incumbent_false_refusal_rate: 0.3,
        false_refusal_rate: 0.1,
        incumbent_false_answer_rate: 0.1,
        false_answer_rate: 0.1,
        gated: true,
      },
    ],
    xlg03_gap: 'met',
    strict_cap_report: 'not_met',
    gate: {
      spec_sha256: HEX(options.specDigit ?? 'a'),
      spec_version: 1,
      passed: true,
      validity: { min_items: true },
      expressions: { false_refusal_drop: true },
      translated_expressions: translated === null ? null : { translated_drop: true },
    },
    fitted_on: {
      tenant_key_sha256: HEX('b'),
      tenant_source: 'operator_declared',
      deployment_mode: options.deploymentMode ?? 'single-tenant',
      multi_tenant_judgment: options.deploymentMode === 'multi-tenant' ? 'owner_accepted_deployment_wide' : 'not_applicable',
      golden_manifest_sha256: HEX('c'),
      golden_item_count: 60,
      effective_config_sha256: HEX('d'),
      retrieval_config_hash_count: 1,
      retrieval_config_hashes_sha256: HEX('e'),
      chunking_profiles: { general: 'legacy' },
      lexical_version: 2,
      lexical_switches: { RAG_LEXICAL_SEARCH: 'true' },
      embedding_profiles_switch: 'off',
      query_layer: false,
      translated_floor: translated !== null,
    },
    run: { run_id: options.runId ?? 'run-001', created_at: '2026-12-06T10:00:00Z', item_count: 60, edge_errors: 0 },
    test_split: { ledger_run_id: 'ledger-001', evaluations: 1 },
    created_at: '2026-12-06T10:05:00Z',
  };
}
