import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, test } from 'vitest';
import { capSeedingPlan, stripAsOfFilters } from '../eval/harness/cap-fixtures.mts';
import { loadRunConfig } from '../eval/harness/run-config.mts';

/**
 * Plan 09-29 (D-43, D-19, R9-CTL): the cap tenant's data is seeded only in runs whose run configuration turns the matching switch on,
 * and the as-of key is stripped from the items of runs that leave the filter off. Pure functions first; the PGlite seeding follows.
 */

const REPO_ROOT = path.join(__dirname, '..');
const RUNS_DIR = path.join(REPO_ROOT, 'eval/config/runs');
const CAP_GOLDEN_FILE = path.join(REPO_ROOT, 'eval/fixtures/cap/golden.jsonl');
const MAIN_GOLDEN_FILE = path.join(REPO_ROOT, 'eval/fixtures/golden.jsonl');

const CAP_RUN_CONFIGS = {
  'cap-all-on': { reference: true, validity: true, asOf: true },
  'cap-keys': { reference: true, validity: false, asOf: false },
  'cap-expansion': { reference: true, validity: false, asOf: false },
  'cap-validity': { reference: false, validity: true, asOf: false },
  'cap-reference': { reference: false, validity: false, asOf: false },
  'cap-as-of': { reference: false, validity: false, asOf: true },
  'cap-layer': { reference: true, validity: true, asOf: true },
  'cap-proposal': { reference: true, validity: true, asOf: true },
} as const;

type Item = { id: string; retrieval_filters?: Record<string, unknown> | null };

function readGolden(file: string): Item[] {
  return fs
    .readFileSync(file, 'utf8')
    .split('\n')
    .filter((line) => line.trim() !== '')
    .map((line) => JSON.parse(line) as Item);
}

const runEnv = (name: string) => loadRunConfig(path.join(RUNS_DIR, `${name}.json`)).env;

describe('capSeedingPlan', () => {
  test('the plan of every registered cap run configuration', () => {
    expect(Object.keys(CAP_RUN_CONFIGS).sort()).toEqual(
      fs
        .readdirSync(RUNS_DIR)
        .filter((file) => /^cap-.*\.json$/.test(file))
        .map((file) => file.replace(/\.json$/, ''))
        .sort(),
    );
    for (const [name, expected] of Object.entries(CAP_RUN_CONFIGS)) {
      expect(capSeedingPlan(runEnv(name)), name).toEqual({ reference: expected.reference, validity: expected.validity });
    }
  });

  test('an env without the phase switches (the main set) seeds nothing', () => {
    expect(capSeedingPlan(undefined)).toEqual({ reference: false, validity: false });
    expect(capSeedingPlan({})).toEqual({ reference: false, validity: false });
    expect(capSeedingPlan({ RAG_PIPELINE: 'v2', RAG_LEXICAL_SEARCH: 'true' })).toEqual({ reference: false, validity: false });
  });

  test('only the literal true turns a part on', () => {
    expect(capSeedingPlan({ RAG_REFERENCE_KEYS: 'TRUE', RAG_IMPORT_VALIDITY: '1' })).toEqual({ reference: false, validity: false });
    expect(capSeedingPlan({ RAG_REFERENCE_KEYS: 'true' })).toEqual({ reference: true, validity: false });
    expect(capSeedingPlan({ RAG_IMPORT_VALIDITY: 'true' })).toEqual({ reference: false, validity: true });
  });
});

describe('stripAsOfFilters', () => {
  const dated = (asOf: string | null, extra: Record<string, unknown> = {}): Item => ({
    id: 'cap-en-neutral-001',
    retrieval_filters: { as_of: asOf, current_only: true, date_range: null, doc_types: null, ...extra },
  });

  test('with the filter off the as-of key goes and every other key stays, as today', () => {
    const items = [dated('2024-06-15', { languages: ['en'] }), { id: 'plain', retrieval_filters: null }, { id: 'no-filters' }];
    const { items: out, stripped } = stripAsOfFilters(items, { RAG_AS_OF_FILTER: 'false' });
    expect(stripped).toBe(1);
    expect(out[0]?.retrieval_filters).toEqual({ current_only: true, date_range: null, doc_types: null, languages: ['en'] });
    expect(out[1]).toEqual({ id: 'plain', retrieval_filters: null });
    expect(out[2]).toEqual({ id: 'no-filters' });
    expect(items[0]?.retrieval_filters?.as_of, 'the input items are not changed').toBe('2024-06-15');
  });

  test('filters left with only defaults keep the form today has (no key added, none dropped)', () => {
    const { items: out } = stripAsOfFilters([dated('2023-06-15')], undefined);
    expect(out[0]?.retrieval_filters).toEqual({ current_only: true, date_range: null, doc_types: null });
  });

  test('with the filter on the items come back unchanged and nothing is counted', () => {
    const items = [dated('2024-06-15')];
    const result = stripAsOfFilters(items, { RAG_AS_OF_FILTER: 'true' });
    expect(result.stripped).toBe(0);
    expect(result.items).toEqual(items);
  });

  test('a null as-of key is removed and not counted', () => {
    const { items: out, stripped } = stripAsOfFilters([dated(null)], {});
    expect(stripped).toBe(0);
    expect(out[0]?.retrieval_filters).toEqual({ current_only: true, date_range: null, doc_types: null });
  });

  test('per run configuration: the strip count over the cap golden file, and zero on the main set', () => {
    const cap = readGolden(CAP_GOLDEN_FILE);
    const dated = cap.filter((item) => item.retrieval_filters?.as_of).length;
    expect(dated).toBeGreaterThan(0);
    for (const [name, expected] of Object.entries(CAP_RUN_CONFIGS)) {
      const result = stripAsOfFilters(cap, runEnv(name));
      expect(result.stripped, name).toBe(expected.asOf ? 0 : dated);
      expect(result.items.some((item) => item.retrieval_filters?.as_of), name).toBe(expected.asOf);
    }
    const main = readGolden(MAIN_GOLDEN_FILE);
    for (const env of [undefined, runEnv('cap-reference'), runEnv('cap-all-on')]) {
      const result = stripAsOfFilters(main, env);
      expect(result.stripped).toBe(0);
      expect(result.items).toEqual(main);
    }
  });
});
