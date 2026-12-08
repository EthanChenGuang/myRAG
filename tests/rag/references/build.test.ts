import { describe, expect, test } from 'vitest';
import {
  REFERENCE_BUILDER_VERSION,
  assembleReferenceKeys,
  buildReferenceKeys,
  createDocumentNameResolver,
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

const REFERENCE_PATTERNS = [
  { name: 'Item of block', pattern: 'item (?<item>[0-9][0-9.]*) of block (?<block>[0-9][0-9.]*)(?: of the (?<doc>[A-Z][a-z]+ Guide))?', flags: 'iu' as const },
  { name: 'Guide mention', pattern: 'see the (?<doc>[A-Z][a-z]+ Guide)(?: block (?<block>[0-9][0-9.]*))?', flags: 'u' as const },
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

describe('cited keys (D-48) and the name resolver (D-39)', () => {
  const withRefs = (aliases: Array<[string, string[]]> = []) => loaded({ reference_patterns: REFERENCE_PATTERNS }, aliases);
  const cites = (rows: Array<{ role: string; chunkId: string; ordinal: number; docKey: string; unitPath: string[] }>) => rows.filter((row) => row.role === 'cites');
  const buildCited = (content: string, options: { aliases?: Array<[string, string[]]>; terminology?: Array<[string, string[]]>; documentKey?: string | null; path?: string[] } = {}) => {
    const rules = withRefs(options.aliases ?? []);
    return buildReferenceKeys({
      documentKey: options.documentKey === undefined ? DOC_KEY : options.documentKey,
      chunks: [chunk('c1', options.path ?? [], content)],
      loaded: rules,
      names: createDocumentNameResolver({ aliases: rules.aliases ?? null, terminology: new Map(options.terminology ?? []) }),
      signal: new AbortController().signal,
    });
  };

  test('a named reference resolves through an imported alias', async () => {
    const outcome = await buildCited('Read item 4 of block 1 of the Quillet Guide first.', { aliases: [['quillet guide', ['quillet-key']]] });
    expect(outcome.kind === 'built' && cites(outcome.rows)).toEqual([{ chunkId: 'c1', role: 'cites', ordinal: 0, docKey: 'quillet-key', unitPath: ['block=1', 'item=4'] }]);
    expect(outcome.kind === 'built' && outcome.counts.cited).toBe(1);
  });

  test('a terminology variant whose canonical is an imported alias resolves to the same key', async () => {
    const outcome = await buildCited('Read item 4 of block 1 of the Quiller Guide first.', {
      aliases: [['quillet guide', ['quillet-key']]],
      terminology: [['quiller guide', ['quillet guide']]],
    });
    expect(outcome.kind === 'built' && cites(outcome.rows).map((row) => row.docKey)).toEqual(['quillet-key']);
  });

  test('a name no alias knows is stored as its normalized spelling', async () => {
    const outcome = await buildCited('Read item 4 of block 1 of the Morrow Guide first.');
    expect(outcome.kind === 'built' && cites(outcome.rows).map((row) => row.docKey)).toEqual(['morrow guide']);
  });

  test('an alias with two keys, or a variant with two canonicals, stores nothing and counts cited_ambiguous', async () => {
    const alias = await buildCited('Read item 4 of block 1 of the Quillet Guide.', { aliases: [['quillet guide', ['quillet-key', 'quillet-other']]] });
    expect(alias.kind === 'built' && cites(alias.rows)).toEqual([]);
    expect(alias.kind === 'built' && alias.counts.cited_ambiguous).toBe(1);
    const variant = await buildCited('Read item 4 of block 1 of the Quiller Guide.', { terminology: [['quiller guide', ['quillet guide', 'quillet manual']]] });
    expect(variant.kind === 'built' && cites(variant.rows)).toEqual([]);
    expect(variant.kind === 'built' && variant.counts.cited_ambiguous).toBe(1);
  });

  test("a reference without a document name takes the citing document's key; without one it is dropped and counted", async () => {
    const own = await buildCited('Compare item 2 of block 3 here.');
    expect(own.kind === 'built' && cites(own.rows).map((row) => [row.docKey, row.unitPath])).toEqual([[DOC_KEY, ['block=3', 'item=2']]]);
    const none = await buildCited('Compare item 2 of block 3 here.', { documentKey: null });
    expect(none.kind === 'built' && cites(none.rows)).toEqual([]);
    expect(none.kind === 'built' && none.counts.cited_no_document).toBe(1);
  });

  test('a document name with no unit is the matcher\'s dropped span and counts doc_only', async () => {
    const outcome = await buildCited('Also see the Quillet Guide for background.');
    expect(outcome.kind === 'built' && cites(outcome.rows)).toEqual([]);
    expect(outcome.kind === 'built' && outcome.counts.doc_only).toBe(1);
  });

  test("the chunk's own heading in its text is dropped as cited_self", async () => {
    const outcome = await buildCited('As item 2 of block 3 says, the steps follow.', { path: ['Block 3', 'Item 2'] });
    expect(outcome.kind === 'built' && outcome.rows).toEqual([{ chunkId: 'c1', role: 'holds', ordinal: 0, docKey: DOC_KEY, unitPath: ['block=3', 'item=2'] }]);
    expect(outcome.kind === 'built' && outcome.counts.cited_self).toBe(1);
  });

  test('two matches of one key give one row; rows keep first-occurrence order with ordinals 0, 1, ...', async () => {
    const outcome = await buildCited('First item 9 of block 1, then item 2 of block 5, again item 9 of block 1 of the Ferrow Guide and item 9 of block 1.', {
      aliases: [['ferrow guide', [DOC_KEY]]],
    });
    expect(outcome.kind === 'built' && cites(outcome.rows).map((row) => [row.ordinal, row.unitPath])).toEqual([
      [0, ['block=1', 'item=9']],
      [1, ['block=5', 'item=2']],
    ]);
  });

  test('cited rows stop at the per-chunk cap and the excess counts cited_capped', () => {
    const references = [1, 2, 3].map((n) => ({ inputIndex: 0, start: n, end: n + 1, patternId: 'ref:0', docName: null, unitPath: [`block=${n}`] }));
    const assembled = assembleReferenceKeys({
      documentKey: DOC_KEY,
      levels: ['block', 'item'],
      chunks: [chunk('c1', [])],
      units: [[]],
      references,
      params: { maxHeldKeysPerChunk: 64, maxCitedKeysPerChunk: 2 },
    });
    expect(assembled.rows.map((row) => row.unitPath)).toEqual([['block=1'], ['block=2']]);
    expect(assembled.counts.cited_capped).toBe(1);
    expect(assembled.truncated).toBe(1);
  });

  test('the resolver alone: alias, terminology, name, ambiguity', () => {
    const resolve = createDocumentNameResolver({
      aliases: new Map([
        ['quillet guide', ['quillet-key']],
        ['split name', ['k1', 'k2']],
      ]),
      terminology: new Map([
        ['quiller guide', ['quillet guide']],
        ['loose name', ['loose canon']],
      ]),
    });
    expect(resolve('quillet guide')).toEqual({ kind: 'key', docKey: 'quillet-key' });
    expect(resolve('quiller guide')).toEqual({ kind: 'key', docKey: 'quillet-key' });
    expect(resolve('loose name')).toEqual({ kind: 'key', docKey: 'loose canon' });
    expect(resolve('split name')).toEqual({ kind: 'ambiguous' });
    expect(resolve('unknown guide')).toEqual({ kind: 'key', docKey: 'unknown guide' });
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
