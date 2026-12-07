import { describe, expect, test } from 'vitest';
import {
  REFERENCE_BUILDER_VERSION,
  assembleReferenceKeys,
  buildReferenceKeys,
  documentReferenceStamp,
  tenantReferenceStamp,
  type LoadedReferenceRuleSet,
  type ReferenceBuildChunk,
  type ReferenceMatchers,
} from '@/lib/rag/references/build';
import { matchReferences, matchUnitPatterns } from '@/lib/rag/references/match';

/**
 * Plan 09-12 (CAP-07, D-12, D-39): the key builder with the real pattern worker of plan 09-08. Documents, units, names and patterns are
 * invented neutral nouns (Ferrow, Quillet; levels block and item).
 */

const DOC_KEY = 'ferrow-key';

const UNIT_PATTERNS = [
  { name: 'Block heading', pattern: '^Block (?<block>[0-9][0-9.]*)', flags: 'u' as const },
  { name: 'Item heading', pattern: '^Item (?<item>[0-9][0-9.]*)', flags: 'u' as const },
];

function loaded(overrides: Partial<LoadedReferenceRuleSet['rules']> = {}, aliases: Array<[string, string[]]> = []): LoadedReferenceRuleSet {
  return {
    kind: 'rules',
    tenantKey: 's:default',
    rules: {
      key_template: '{doc}/{block}/{item}',
      document_key_attribute: 'ferrow_key',
      unit_patterns: UNIT_PATTERNS,
      reference_patterns: [],
      ...overrides,
    },
    levels: ['block', 'item'],
    version: 3,
    rulesDigest: 'r'.repeat(64),
    aliasesDigest: 'a'.repeat(64),
    aliasCount: aliases.length,
    droppedPatterns: 0,
    aliases: new Map(aliases),
  };
}

const chunk = (id: string, sectionPath: string[], content = 'Plain neutral text about a process.'): ReferenceBuildChunk => ({ id, sectionPath, content });

const build = (chunks: ReferenceBuildChunk[], options: { documentKey?: string | null; rules?: LoadedReferenceRuleSet; match?: ReferenceMatchers } = {}) =>
  buildReferenceKeys({
    documentKey: options.documentKey === undefined ? DOC_KEY : options.documentKey,
    chunks,
    loaded: options.rules ?? loaded(),
    signal: new AbortController().signal,
    ...(options.match ? { match: options.match } : {}),
  });

function counting(): { calls: number; match: ReferenceMatchers } {
  const state = {
    calls: 0,
    match: {
      matchUnitPatterns: (async (...args: Parameters<typeof matchUnitPatterns>) => {
        state.calls += 1;
        return matchUnitPatterns(...args);
      }) as typeof matchUnitPatterns,
      matchReferences: (async (...args: Parameters<typeof matchReferences>) => {
        state.calls += 1;
        return matchReferences(...args);
      }) as typeof matchReferences,
    },
  };
  return state;
}

describe('held keys from the section path (D-12)', () => {
  test('a matched path gives (doc key, template-ordered unit path); a free-text element adds nothing', async () => {
    const outcome = await build([chunk('c1', ['Ferrow Handbook', 'Block 2', 'Item 3.1'])]);
    expect(outcome.kind).toBe('built');
    if (outcome.kind !== 'built') return;
    expect(outcome.rows).toEqual([{ chunkId: 'c1', role: 'holds', ordinal: 0, docKey: DOC_KEY, unitPath: ['block=2', 'item=3.1'] }]);
    expect(outcome.counts.chunks_with_unit_path).toBe(1);
    expect(outcome.counts.held).toBe(1);
  });

  test('an inner element first still gives the template order', async () => {
    const outcome = await build([chunk('c1', ['Item 3.1', 'Block 2'])]);
    expect(outcome.kind === 'built' && outcome.rows.map((row) => row.unitPath)).toEqual([['block=2', 'item=3.1']]);
  });

  test('markers 3.1 and 31 stay two different unit paths', async () => {
    const outcome = await build([chunk('c1', ['Block 2', 'Item 3.1']), chunk('c2', ['Block 2', 'Item 31'])]);
    expect(outcome.kind === 'built' && outcome.rows.map((row) => row.unitPath)).toEqual([
      ['block=2', 'item=3.1'],
      ['block=2', 'item=31'],
    ]);
  });

  test('two chunks of one split section both hold the same key', async () => {
    const outcome = await build([chunk('c1', ['Block 4']), chunk('c2', ['Block 4'])]);
    expect(outcome.kind === 'built' && outcome.rows).toEqual([
      { chunkId: 'c1', role: 'holds', ordinal: 0, docKey: DOC_KEY, unitPath: ['block=4'] },
      { chunkId: 'c2', role: 'holds', ordinal: 0, docKey: DOC_KEY, unitPath: ['block=4'] },
    ]);
  });

  test('a level matched twice holds nothing and counts a path conflict', async () => {
    const outcome = await build([chunk('c1', ['Block 2', 'Block 5', 'Item 1'])]);
    expect(outcome.kind === 'built' && outcome.rows).toEqual([]);
    expect(outcome.kind === 'built' && outcome.counts.path_conflicts).toBe(1);
  });

  test('an empty path, or free text only, holds nothing and counts as without unit path', async () => {
    const outcome = await build([chunk('c1', []), chunk('c2', ['Ferrow Handbook', 'Opening words'])]);
    expect(outcome.kind === 'built' && outcome.rows).toEqual([]);
    expect(outcome.kind === 'built' && outcome.counts.chunks_without_unit_path).toBe(2);
  });

  test('no document key: no held row and document_key_missing 1', async () => {
    const outcome = await build([chunk('c1', ['Block 2'])], { documentKey: null });
    expect(outcome.kind === 'built' && outcome.rows).toEqual([]);
    expect(outcome.kind === 'built' && outcome.counts.document_key_missing).toBe(1);
    expect(outcome.kind === 'built' && outcome.counts.chunks_with_unit_path).toBe(1);
  });

  test('a matcher timeout gives the outcome timeout and no rows', async () => {
    const outcome = await build([chunk('c1', ['Block 2'])], {
      match: { matchUnitPatterns: (async () => ({ kind: 'timeout' })) as never, matchReferences: (async () => ({ kind: 'timeout' })) as never },
    });
    expect(outcome).toEqual({ kind: 'timeout' });
  });

  test('a rule set with neither unit nor reference patterns makes no worker call', async () => {
    const probe = counting();
    const outcome = await build([chunk('c1', ['Block 2'])], { rules: loaded({ unit_patterns: [], reference_patterns: [] }), match: probe.match });
    expect(outcome).toEqual({ kind: 'no_rules' });
    expect(probe.calls).toBe(0);
  });

  test('held keys above the per-chunk cap are counted (pure assembly)', () => {
    const assembled = assembleReferenceKeys({
      documentKey: DOC_KEY,
      levels: ['block'],
      chunks: [chunk('c1', ['Block 1'])],
      units: [[{ level: 'block', marker: '1' }]],
      params: { maxHeldKeysPerChunk: 0, maxCitedKeysPerChunk: 32 },
    });
    expect(assembled.rows).toEqual([]);
    expect(assembled.counts.held_capped).toBe(1);
    expect(assembled.truncated).toBe(1);
  });
});

describe('stamps', () => {
  const base = { version: 3, rulesDigest: 'r'.repeat(64), aliasesDigest: 'a'.repeat(64), terminologyVersion: 't1', paramsVersion: 'p1' };

  test('the tenant stamp is 64 hexadecimal characters and moves with every input', () => {
    const stamp = tenantReferenceStamp(base);
    expect(stamp).toMatch(/^[0-9a-f]{64}$/);
    expect(REFERENCE_BUILDER_VERSION).toBeGreaterThanOrEqual(1);
    for (const change of [{ version: 4 }, { rulesDigest: 'x' }, { aliasesDigest: 'y' }, { terminologyVersion: 't2' }, { paramsVersion: 'p2' }]) {
      expect(tenantReferenceStamp({ ...base, ...change })).not.toBe(stamp);
    }
    expect(tenantReferenceStamp({ ...base })).toBe(stamp);
  });

  test('the document stamp moves with the document key', () => {
    const tenant = tenantReferenceStamp(base);
    const one = documentReferenceStamp(tenant, DOC_KEY);
    expect(one).toMatch(/^[0-9a-f]{64}$/);
    expect(documentReferenceStamp(tenant, 'quillet-key')).not.toBe(one);
    expect(documentReferenceStamp(tenant, null)).not.toBe(one);
    expect(documentReferenceStamp(tenant, DOC_KEY)).toBe(one);
  });
});
