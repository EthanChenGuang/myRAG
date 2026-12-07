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
