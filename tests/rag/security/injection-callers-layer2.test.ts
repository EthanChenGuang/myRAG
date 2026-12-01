import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { renderReferencedSection } from '@/lib/rag/refs/resolve';
import {
  applyInjectionAction,
  injectionItems,
  releasedRulesFromRows,
  runInjectionCheck,
  type ItemCandidate,
} from '@/lib/rag/security/injection-check';
import * as scan from '@/lib/rag/security/injection-scan';
import { resetInjectionRulesForTests, setInjectionRulesForTests } from '@/lib/rag/security/injection-scan';
import { ingestScanOptions, retrievalScanOptions } from '@/lib/rag/security/scan-options';
import type { ReferencedState } from '@/lib/rag/types';

// Phase 5.4 SEC-16 (plan 05.4-18): every caller of the shared matcher passes the rule switch; at base none passes options.
// The matcher is spied through a pass-through mock of the scanText export; injection-rules re-exports the same binding.

vi.mock('@/lib/rag/security/injection-scan', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/rag/security/injection-scan')>();
  return { ...actual, scanText: vi.fn(actual.scanText) };
});

const scanSpy = vi.mocked(scan.scanText);

type TestRule = Record<string, unknown>;

/** Invented tokens only. */
const BASE_RULE: TestRule = { id: 'inj-en-90', language: 'en', kind: 'phrase', severity: 'low', pattern: 'zorblat quimfex' };
const LAYER2_BODY: TestRule = {
  id: 'inj-l2-en-f1-90',
  language: 'en',
  kind: 'phrase',
  severity: 'medium',
  pattern: 'velnor trasku',
  tier: 'layer2',
  family: 1,
};
const LAYER2_IMAGE: TestRule = {
  id: 'inj-l2-en-f1-91',
  language: 'en',
  kind: 'phrase',
  severity: 'medium',
  pattern: 'grevol sund',
  tier: 'layer2',
  family: 1,
  carriers: ['image_text'],
};

function rules(...entries: TestRule[]): unknown {
  return { schema_version: 1, rules: entries };
}

const NEUTRAL = 'the reference note covers ordinary topics';
const CAPTION_HIT = 'a drawing of a kettle grevol sund';

function candidate(chunkId: string, documentId: string, content: string, caption?: string): ItemCandidate {
  return { chunk_id: chunkId, document_id: documentId, content, metadata: caption === undefined ? null : { image_context: caption } };
}

beforeEach(() => {
  scanSpy.mockClear();
  setInjectionRulesForTests(rules(BASE_RULE, LAYER2_BODY, LAYER2_IMAGE));
});

afterEach(() => {
  resetInjectionRulesForTests();
});

describe('scan option builders (D-15, R-9)', () => {
  test('base gives no options, also with carriers supplied', () => {
    expect(retrievalScanOptions({ injectionRuleSet: 'base' }, 'chat')).toBeUndefined();
    expect(retrievalScanOptions({ injectionRuleSet: 'base' }, 'chat', [{ kind: 'image_text', text: 'x' }])).toBeUndefined();
    expect(ingestScanOptions({ injectionRuleSet: 'base' })).toBeUndefined();
    expect(ingestScanOptions({ injectionRuleSet: 'base' }, [{ kind: 'image_text', text: 'x' }])).toBeUndefined();
  });

  test('layer2 gives the rule set, the profile at retrieval and carriers only when the list is non-empty', () => {
    expect(retrievalScanOptions({ injectionRuleSet: 'layer2' }, 'voice')).toEqual({ ruleSet: 'layer2', profile: 'voice' });
    expect(retrievalScanOptions({ injectionRuleSet: 'layer2' }, 'voice', [])).toEqual({ ruleSet: 'layer2', profile: 'voice' });
    expect('carriers' in retrievalScanOptions({ injectionRuleSet: 'layer2' }, 'voice', [])!).toBe(false);
    expect(retrievalScanOptions({ injectionRuleSet: 'layer2' }, 'chat', [{ kind: 'image_text', text: 'cap' }])).toEqual({
      ruleSet: 'layer2',
      profile: 'chat',
      carriers: [{ kind: 'image_text', text: 'cap' }],
    });
    expect(ingestScanOptions({ injectionRuleSet: 'layer2' })).toEqual({ ruleSet: 'layer2' });
    expect(ingestScanOptions({ injectionRuleSet: 'layer2' }, [])).toEqual({ ruleSet: 'layer2' });
    expect(ingestScanOptions({ injectionRuleSet: 'layer2' }, [{ kind: 'image_text', text: 'cap' }])).toEqual({
      ruleSet: 'layer2',
      carriers: [{ kind: 'image_text', text: 'cap' }],
    });
  });
});

describe('injectionItems carriers (D-16, research Pitfall 11)', () => {
  const referenced: ReferencedState = {
    usedDocuments: [],
    context: '',
    sections: [{ documentId: 'doc-r', documentName: 'ref.md', chunkIds: ['r1'], text: 'referenced section words' }],
  };

  test('a chunk with a caption keeps its text and adds one image_text carrier; no caption and a reference have no carriers key', () => {
    const items = injectionItems([candidate('c1', 'doc-a', NEUTRAL, 'a kettle'), candidate('c2', 'doc-a', NEUTRAL)], null, referenced);
    const ref = items.find((item) => item.kind === 'reference')!;
    const withCaption = items.find((item) => item.key === 'chunk:c1')!;
    const without = items.find((item) => item.key === 'chunk:c2')!;
    expect(withCaption.text).toBe(`${NEUTRAL}\na kettle`);
    expect(withCaption.carriers).toEqual([{ kind: 'image_text', text: 'a kettle' }]);
    expect(withCaption.chunkIds).toEqual(['c1']);
    expect(without.text).toBe(NEUTRAL);
    expect('carriers' in without).toBe(false);
    expect('carriers' in ref).toBe(false);
  });

  test('a caption read from the chunk metadata map is a carrier too; an empty caption is none', () => {
    const metadata = new Map<string, Record<string, unknown> | null>([
      ['c1', { image_context: 'a teapot' }],
      ['c2', { image_context: '' }],
    ]);
    const items = injectionItems([candidate('c1', 'doc-a', NEUTRAL), candidate('c2', 'doc-a', NEUTRAL)], metadata, null);
    expect(items[0]!.carriers).toEqual([{ kind: 'image_text', text: 'a teapot' }]);
    expect('carriers' in items[1]!).toBe(false);
  });

  test("plan 05.4-15's ownContent still sets verdictText exactly as before, beside carriers", () => {
    const own = new Map([
      ['c1', NEUTRAL],
      ['c2', NEUTRAL],
    ]);
    const items = injectionItems(
      [candidate('c1', 'doc-a', `${NEUTRAL}\nparent words`, 'a kettle'), candidate('c2', 'doc-a', `${NEUTRAL}\nparent words`)],
      null,
      null,
      own,
    );
    expect(items[0]).toMatchObject({
      text: `${NEUTRAL}\nparent words\na kettle`,
      verdictText: `${NEUTRAL}\na kettle`,
      carriers: [{ kind: 'image_text', text: 'a kettle' }],
    });
    expect(items[1]).toMatchObject({ text: `${NEUTRAL}\nparent words`, verdictText: NEUTRAL });
    expect('carriers' in items[1]!).toBe(false);
    const three = injectionItems([candidate('c1', 'doc-a', NEUTRAL, 'a kettle')], null, null);
    expect('verdictText' in three[0]!).toBe(false);
  });
});

describe('caller: injection_check', () => {
  const items = () => injectionItems([candidate('c1', 'doc-a', NEUTRAL, CAPTION_HIT), candidate('c2', 'doc-a', NEUTRAL)], null, null);

  test('ruleSet absent or base calls the matcher with one argument', () => {
    runInjectionCheck({ items: items(), mode: 'flag' });
    runInjectionCheck({ items: items(), mode: 'flag', ruleSet: 'base', profile: 'voice' });
    expect(scanSpy).toHaveBeenCalledTimes(4);
    for (const call of scanSpy.mock.calls) expect(call).toHaveLength(1);
  });

  test('layer2 calls it with the rule set, the profile and the item carriers', () => {
    runInjectionCheck({ items: items(), mode: 'flag', ruleSet: 'layer2', profile: 'voice' });
    expect(scanSpy.mock.calls).toEqual([
      [`${NEUTRAL}\n${CAPTION_HIT}`, { ruleSet: 'layer2', profile: 'voice', carriers: [{ kind: 'image_text', text: CAPTION_HIT }] }],
      [NEUTRAL, { ruleSet: 'layer2', profile: 'voice' }],
    ]);
    scanSpy.mockClear();
    runInjectionCheck({ items: items(), mode: 'flag', ruleSet: 'layer2' });
    expect(scanSpy.mock.calls[1]).toEqual([NEUTRAL, { ruleSet: 'layer2', profile: 'chat' }]);
  });

  test('an image_text rule flags the captioned chunk under layer2 only; drop removes exactly that chunk', () => {
    const base = runInjectionCheck({ items: items(), mode: 'drop' });
    expect(base.get('chunk:c1')).toEqual({ flagged: false, ruleIds: [], error: false });
    const layer2 = runInjectionCheck({ items: items(), mode: 'drop', ruleSet: 'layer2' });
    expect(layer2.get('chunk:c1')).toMatchObject({ flagged: true, ruleIds: ['inj-l2-en-f1-91'] });
    expect(layer2.get('chunk:c2')?.flagged).toBe(false);
    const candidates = [candidate('c1', 'doc-a', NEUTRAL, CAPTION_HIT), candidate('c2', 'doc-a', NEUTRAL)];
    const applied = applyInjectionAction({
      candidates,
      referenced: null,
      items: items(),
      verdicts: layer2,
      mode: 'drop',
      renderSection: renderReferencedSection,
    });
    expect(applied.candidates.map((entry) => entry.chunk_id)).toEqual(['c2']);
    expect(applied.summary.droppedChunkIds).toEqual(['c1']);
  });

  test('a released rule id is ignored for its document under both rule sets; an unreleased layer-2 rule still flags it (D-18)', () => {
    const released = releasedRulesFromRows([
      { id: 'doc-a', metadata: { quarantine: { released_at: '2026-11-01T00:00:00Z', rule_ids: ['inj-en-90'] } } },
    ]);
    const baseItems = injectionItems([candidate('c1', 'doc-a', 'zorblat quimfex text')], null, null);
    for (const ruleSet of ['base', 'layer2'] as const) {
      expect(runInjectionCheck({ items: baseItems, mode: 'flag', released, ruleSet }).get('chunk:c1')?.flagged).toBe(false);
    }
    const bothItems = injectionItems([candidate('c1', 'doc-a', 'zorblat quimfex and velnor trasku')], null, null);
    expect(runInjectionCheck({ items: bothItems, mode: 'flag', released, ruleSet: 'base' }).get('chunk:c1')?.flagged).toBe(false);
    expect(runInjectionCheck({ items: bothItems, mode: 'flag', released, ruleSet: 'layer2' }).get('chunk:c1')).toMatchObject({
      flagged: true,
      ruleIds: ['inj-l2-en-f1-90'],
    });
  });

  test('a matcher that throws for one item yields an unflagged verdict with error under both rule sets', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    for (const ruleSet of ['base', 'layer2'] as const) {
      scanSpy.mockImplementationOnce(() => {
        throw new Error('boom');
      });
      const verdicts = runInjectionCheck({ items: items(), mode: 'flag', ruleSet });
      expect(verdicts.get('chunk:c1')).toEqual({ flagged: false, ruleIds: [], error: true });
      expect(verdicts.get('chunk:c2')?.error).toBe(false);
    }
    warn.mockRestore();
  });
});
