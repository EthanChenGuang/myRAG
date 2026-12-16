import { afterEach, describe, expect, test, vi } from 'vitest';

vi.mock('@/lib/rag/identifiers/probe-worker', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/rag/identifiers/probe-worker')>();
  return { ...actual, runPatternInWorker: vi.fn(actual.runPatternInWorker) };
});

const worker = await import('@/lib/rag/identifiers/probe-worker');
const { checkReferenceRuleSet, validateReferenceRuleSet } = await import('@/lib/rag/references/validate');
const { matchReferences } = await import('@/lib/rag/references/match');

const TRACER = {
  key_template: '{doc}/{part}',
  document_key_attribute: 'doc_code',
  reference_patterns: [{ name: 'cite', pattern: '(?<doc>Zorvex [A-Z]+) part (?<part>[0-9][0-9.]*)' }],
  unit_patterns: [{ name: 'head', pattern: '^Part (?<part>[0-9][0-9.]*)' }],
};

afterEach(() => {
  vi.mocked(worker.runPatternInWorker).mockClear();
});

describe('reference rule sets: tracer', () => {
  test('a valid rule set passes the save-time check, which probes both patterns', async () => {
    expect(await checkReferenceRuleSet(TRACER)).toEqual({ ok: true, levels: ['part'] });
    expect(vi.mocked(worker.runPatternInWorker).mock.calls.length).toBeGreaterThanOrEqual(2);
  });

  test('matchReferences gives one normalized reference on the default lane', async () => {
    const input = 'see Zorvex QL part 3.2 for details';
    const result = await matchReferences(TRACER, [input]);
    if (result.kind !== 'ok') throw new Error(`unexpected ${result.kind}`);
    expect(result.references).toHaveLength(1);
    const [ref] = result.references;
    expect(ref).toMatchObject({ inputIndex: 0, patternId: 'ref:0', docName: 'zorvex ql', unitPath: ['part=3.2'] });
    expect(ref.start).toBeGreaterThanOrEqual(0);
    expect(ref.end).toBeLessThanOrEqual(input.length);
    expect(input.slice(ref.start, ref.end)).toBe('Zorvex QL part 3.2');
    const call = vi.mocked(worker.runPatternInWorker).mock.calls[0];
    expect(call[0].captureGroups).toBe(true);
    expect((call[1] as { lane?: string } | undefined)?.lane ?? 'default').toBe('default');
  });

  test('a backreference is refused at its path and makes no worker call for matching', async () => {
    const rules = { ...TRACER, reference_patterns: [{ name: 'cite', pattern: '(?<doc>[a-z]+) (?<part>[0-9]+)\\1' }] };
    const verdict = validateReferenceRuleSet(rules);
    expect(verdict).toEqual({ ok: false, findings: [{ path: 'reference_patterns.0.pattern', code: 'backreference' }] });
    const result = await matchReferences(rules, ['velk 12 12']);
    expect(result).toEqual({ kind: 'ok', references: [], skipped: ['ref:0'], dropped: 0 });
    expect(worker.runPatternInWorker).not.toHaveBeenCalled();
  });
});

const { REFERENCE_RULE_FINDING_CODES } = await import('@/lib/rag/references/validate');

type Rules = Record<string, unknown>;

function withRef(pattern: string, extra: Record<string, unknown> = {}): Rules {
  return { ...TRACER, reference_patterns: [{ name: 'cite', pattern, ...extra }] };
}
function withUnit(pattern: string): Rules {
  return { ...TRACER, unit_patterns: [{ name: 'head', pattern }] };
}
const twoRefs = (a: Record<string, unknown>, b: Record<string, unknown>): Rules => ({ ...TRACER, reference_patterns: [a, b] });
const REF = TRACER.reference_patterns[0];

const STATIC_CASES: Array<[string, unknown, string, string]> = [
  ['invalid_shape', 'not an object', '', 'invalid_shape'],
  ['invalid_shape', { ...TRACER, reference_patterns: 'x' }, 'reference_patterns', 'invalid_shape'],
  ['template_too_long', { ...TRACER, key_template: `{doc}/{part}${'x'.repeat(189)}` }, 'key_template', 'template_too_long'],
  ['template_must_start_with_doc', { ...TRACER, key_template: '{part}/{doc}' }, 'key_template', 'template_must_start_with_doc'],
  ['template_bad_placeholder', { ...TRACER, key_template: '{doc}/{Part}' }, 'key_template', 'template_bad_placeholder'],
  ['template_duplicate_level', { ...TRACER, key_template: '{doc}/{part}/{part}' }, 'key_template', 'template_duplicate_level'],
  ['template_level_count', { ...TRACER, key_template: '{doc}' }, 'key_template', 'template_level_count'],
  ['template_stray_brace', { ...TRACER, key_template: '{doc}/part}' }, 'key_template', 'template_stray_brace'],
  ['invalid_attribute_name', { ...TRACER, document_key_attribute: 'Doc Code' }, 'document_key_attribute', 'invalid_attribute_name'],
  ['no_patterns', { ...TRACER, unit_patterns: [] }, 'unit_patterns', 'no_patterns'],
  [
    'too_many_patterns',
    { ...TRACER, reference_patterns: Array.from({ length: 21 }, (_, i) => ({ name: `n${i}`, pattern: `v${i} (?<part>[0-9]+)` })) },
    'reference_patterns',
    'too_many_patterns',
  ],
  ['name_empty', twoRefs({ ...REF, name: '  ' }, { name: 'b', pattern: 'w (?<part>[0-9]+)' }), 'reference_patterns.0.name', 'name_empty'],
  ['name_too_long', withRef(REF.pattern, { name: 'n'.repeat(81) }), 'reference_patterns.0.name', 'name_too_long'],
  ['duplicate_name', twoRefs(REF, { name: 'cite', pattern: 'w (?<part>[0-9]+)' }), 'reference_patterns.1.name', 'duplicate_name'],
  ['duplicate_pattern', twoRefs(REF, { name: 'b', pattern: REF.pattern }), 'reference_patterns.1.pattern', 'duplicate_pattern'],
  ['invalid_flags', withRef(REF.pattern, { flags: 'gi' }), 'reference_patterns.0.flags', 'invalid_flags'],
  ['unknown_group', withRef('(?<part>[0-9]+) (?<other>[a-z]+)'), 'reference_patterns.0.pattern', 'unknown_group'],
  ['duplicate_group', withUnit('^Part (?<part>[0-9]+)|^Item (?<part>[0-9]+)'), 'unit_patterns.0.pattern', 'duplicate_group'],
  ['missing_level_group', withRef('(?<doc>Zorvex [A-Z]+) part [0-9]+'), 'reference_patterns.0.pattern', 'missing_level_group'],
  ['doc_group_not_allowed', withUnit('^(?<doc>[A-Z]+) (?<part>[0-9]+)'), 'unit_patterns.0.pattern', 'doc_group_not_allowed'],
  ['unit_group_count', withUnit('^Part [0-9]+'), 'unit_patterns.0.pattern', 'unit_group_count'],
  ['heading_not_anchored', withUnit('Part (?<part>[0-9]+)'), 'unit_patterns.0.pattern', 'heading_not_anchored'],
  ['too_long', withRef(`(?<part>[0-9]+)${'x'.repeat(190)}`), 'reference_patterns.0.pattern', 'too_long'],
  ['invalid_regex', withRef('(?<part>[0-9]+'), 'reference_patterns.0.pattern', 'invalid_regex'],
  ['backreference', withRef('(?<part>[0-9]+)\\1'), 'reference_patterns.0.pattern', 'backreference'],
  ['lookbehind', withRef('(?<=a)(?<part>[0-9]+)'), 'reference_patterns.0.pattern', 'lookbehind'],
  ['nested_unbounded_quantifier', withRef('(?<part>(?:[0-9]+)+)'), 'reference_patterns.0.pattern', 'nested_unbounded_quantifier'],
  ['matches_empty', withRef('(?<part>[0-9]*)'), 'reference_patterns.0.pattern', 'matches_empty'],
];

describe('reference rule sets: every finding code', () => {
  test.each(STATIC_CASES)('%s', (_label, input, path, code) => {
    const verdict = validateReferenceRuleSet(input);
    expect(verdict.ok).toBe(false);
    if (verdict.ok) return;
    expect(verdict.findings).toContainEqual({ path, code });
    for (const finding of verdict.findings) expect(Object.keys(finding).sort()).toEqual(['code', 'path']);
  });

  test('probe_too_slow comes from the probe for a catastrophic shape', async () => {
    const rules = withRef('(?<part>(?:x|x)*y)');
    expect(validateReferenceRuleSet(rules).ok).toBe(true);
    expect(await checkReferenceRuleSet(rules)).toEqual({ ok: false, findings: [{ path: 'reference_patterns.0.pattern', code: 'probe_too_slow' }] });
  }, 10_000);

  test('every code of the list is produced by a case, and no finding holds pattern text', () => {
    const produced = new Set([...STATIC_CASES.map((c) => c[3]), 'probe_too_slow']);
    expect(REFERENCE_RULE_FINDING_CODES.filter((code) => !produced.has(code))).toEqual([]);
    for (const [, input] of STATIC_CASES) {
      const verdict = validateReferenceRuleSet(input);
      const text = JSON.stringify(verdict);
      expect(text).not.toContain('[0-9]');
      expect(text).not.toContain('Zorvex');
    }
  });

  test('findings are ordered by path, then by the code list', () => {
    const verdict = validateReferenceRuleSet({ ...TRACER, key_template: '{doc}', reference_patterns: [{ name: '', pattern: '(?<part>[0-9]+)\\1', flags: 'x' }] });
    expect(verdict).toEqual({
      ok: false,
      findings: [
        { path: 'key_template', code: 'template_level_count' },
        { path: 'reference_patterns.0.name', code: 'name_empty' },
        { path: 'reference_patterns.0.flags', code: 'invalid_flags' },
        { path: 'reference_patterns.0.pattern', code: 'backreference' },
      ],
    });
  });
});
