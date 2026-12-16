import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

// Plan 08-26 (PYR-04, D-05): every capability the Python runtime declares supported has a parity pair in the standing spec, so the
// capability file cannot grow without one. A pair is a python-* run with --python-retrieval (without --python-retrieval-fail) whose
// equal_runs and equal_retrieval checks name a TS reference run on the same base run config and env overlay.

const REPO_ROOT = path.resolve(__dirname, '../../..');
const CAPABILITY_FILE = path.join(REPO_ROOT, 'config/rag/python-runtime-capabilities.json');
const SPEC_FILE = path.join(REPO_ROOT, 'eval/config/phase8-stage4-comparison.json');

/** The run of the spec that proves each supported capability code; a supported code missing here fails the test. */
const CAPABILITY_RUNS: Readonly<Record<string, readonly string[]>> = {
  dense_search: ['python-dense'],
  lexical_search: ['python-lexical'],
  lexical_bm25: ['python-lexical-bm25'],
  lexical_df_cluster: ['python-lexical-bm25-cluster-df'],
  query_variants: ['python-query-variants'],
  variant_filters: ['python-variant-filters'],
  rerank_hosted: ['python-rerank-hosted'],
  refusal_floor_translated: ['python-floor-translated'],
};

/** Configurations the plan names beside the capability codes; each keeps its pair too. */
const REQUIRED_RUNS = ['python-refusal-threshold', 'python-access-groups', 'python-fallback'] as const;

interface Check {
  kind?: string;
  reference?: string;
  require_stages?: string[];
  require_stage_status?: string;
  ignore_stages?: string[];
  against?: string;
}

interface Run {
  name: string;
  fixture_mode: string;
  base?: string;
  env?: Record<string, string>;
  harness_flags?: string[];
  checks: Array<string | Check>;
}

interface Spec {
  schema_version: number;
  runs: Run[];
}

interface Capabilities {
  supported: Array<{ code: string }>;
}

function readJson<T>(file: string): T {
  return JSON.parse(fs.readFileSync(file, 'utf8')) as T;
}

function checksOf(run: Run, kind: string): Check[] {
  return run.checks.filter((check): check is Check => typeof check !== 'string' && check.kind === kind);
}

/** The reason a python-* run is not a parity pair of `spec`, or null. */
export function pairProblem(spec: Spec, name: string, fallback = false): string | null {
  const run = spec.runs.find((entry) => entry.name === name);
  if (!run) return `no run ${name}`;
  const flags = run.harness_flags ?? [];
  if (!flags.includes('--python-retrieval')) return `${name} lacks --python-retrieval`;
  if (flags.includes('--python-retrieval-fail') !== fallback) return `${name} ${fallback ? 'lacks' : 'carries'} --python-retrieval-fail`;
  const equalRuns = checksOf(run, 'equal_runs');
  const equalRetrieval = checksOf(run, 'equal_retrieval');
  const latency = checksOf(run, 'latency_budget');
  if (equalRuns.length !== 1 || equalRetrieval.length !== 1) return `${name} needs one equal_runs and one equal_retrieval check`;
  const reference = equalRuns[0].reference;
  if (!reference || equalRetrieval[0].reference !== reference) return `${name}: equal_runs and equal_retrieval name different references`;
  if (latency.length !== 1 || latency[0].against !== reference) return `${name} needs a latency_budget against ${reference}`;
  const retrieval = equalRetrieval[0];
  if (!(retrieval.require_stages ?? []).includes('python_runtime')) return `${name} does not require python_runtime`;
  const status = retrieval.require_stage_status ?? 'ok';
  if (status !== (fallback ? 'skipped' : 'ok')) return `${name} requires python_runtime ${status}`;
  const index = spec.runs.findIndex((entry) => entry.name === name);
  const ref = spec.runs.slice(0, index).find((entry) => entry.name === reference);
  if (!ref) return `${name}: reference ${reference} is not an earlier run`;
  if ((ref.harness_flags ?? []).length > 0) return `${name}: reference ${reference} is not a TS run`;
  if (ref.base !== run.base || JSON.stringify(ref.env ?? {}) !== JSON.stringify(run.env ?? {}) || ref.fixture_mode !== run.fixture_mode) {
    return `${name}: reference ${reference} runs another base, env overlay or fixture mode`;
  }
  return null;
}

/** Supported capability codes without a mapped pair, or whose mapped pair is not a parity pair of `spec`. */
export function uncoveredCapabilities(capabilities: Capabilities, spec: Spec, map: Readonly<Record<string, readonly string[]>> = CAPABILITY_RUNS): string[] {
  const problems: string[] = [];
  for (const { code } of capabilities.supported) {
    const runs = map[code];
    if (!runs || runs.length === 0) {
      problems.push(`${code}: no parity run mapped`);
      continue;
    }
    for (const name of runs) {
      const problem = pairProblem(spec, name);
      if (problem) problems.push(`${code}: ${problem}`);
    }
  }
  return problems;
}

describe('Python runtime capability coverage (plan 08-26, D-05)', () => {
  const capabilities = readJson<Capabilities>(CAPABILITY_FILE);
  const spec = readJson<Spec>(SPEC_FILE);

  it('the spec is a schema-2 switch comparison', () => {
    expect(spec.schema_version).toBe(2);
  });

  it('every supported capability has a parity pair in the standing spec', () => {
    expect(capabilities.supported.length).toBeGreaterThan(0);
    expect(uncoveredCapabilities(capabilities, spec)).toEqual([]);
  });

  it('the map names no code the capability file does not declare supported', () => {
    const supported = new Set(capabilities.supported.map((entry) => entry.code));
    expect(Object.keys(CAPABILITY_RUNS).filter((code) => !supported.has(code))).toEqual([]);
  });

  it('the refusal threshold, access groups and the fallback keep their pairs', () => {
    expect(REQUIRED_RUNS.filter((name) => name !== 'python-fallback').map((name) => pairProblem(spec, name)).filter(Boolean)).toEqual([]);
    expect(pairProblem(spec, 'python-fallback', true)).toBeNull();
  });

  it('a supported code without a run fails', () => {
    const grown: Capabilities = { supported: [...capabilities.supported, { code: 'new_feature' }] };
    expect(uncoveredCapabilities(grown, spec)).toEqual(['new_feature: no parity run mapped']);
  });

  it('a mapped run missing from the spec, or not a parity pair, fails', () => {
    const withoutDense: Spec = { ...spec, runs: spec.runs.filter((run) => run.name !== 'python-dense') };
    expect(uncoveredCapabilities(capabilities, withoutDense)).toContain('dense_search: no run python-dense');
    const noFlag: Spec = {
      ...spec,
      runs: spec.runs.map((run) => (run.name === 'python-lexical' ? { ...run, harness_flags: [] } : run)),
    };
    expect(uncoveredCapabilities(capabilities, noFlag)).toContain('lexical_search: python-lexical lacks --python-retrieval');
    const otherBase: Spec = {
      ...spec,
      runs: spec.runs.map((run) => (run.name === 'python-lexical-bm25' ? { ...run, base: 'eval/config/runs/v2-all-off.json' } : run)),
    };
    expect(uncoveredCapabilities(capabilities, otherBase)).toContain(
      'lexical_bm25: python-lexical-bm25: reference v2-lexical-bm25-on runs another base, env overlay or fixture mode',
    );
  });

  it('every python-* run of the spec is a pair, and no CI run reaches a live service or a real key', () => {
    for (const run of spec.runs.filter((entry) => entry.name.startsWith('python-'))) {
      expect(pairProblem(spec, run.name, (run.harness_flags ?? []).includes('--python-retrieval-fail'))).toBeNull();
    }
    const text = fs.readFileSync(SPEC_FILE, 'utf8');
    expect(text).not.toMatch(/--base-url|live-|https?:\/\//);
    for (const run of spec.runs) {
      const base = readJson<{ env?: Record<string, string> }>(path.join(REPO_ROOT, run.base ?? ''));
      for (const [name, value] of Object.entries(base.env ?? {})) {
        if (/_API_KEY$/.test(name)) expect(['', 'fixture']).toContain(value);
      }
    }
  });
});
