import { afterEach, describe, expect, test } from 'vitest';
import type { InjectionRuleSet } from '@/lib/rag-eval/contracts.generated';
import {
  CARRIER_KIND_ORDER,
  extractCarriers,
  resetExtractCarriersForTests,
  setExtractCarriersForTests,
  type CarrierKind,
  type CarrierText,
} from '@/lib/rag/security/injection-carriers';
import {
  loadInjectionCarrierConfig,
  loadInjectionViewConfig,
  resetInjectionMatcherDataForTests,
  setInjectionCarrierConfigForTests,
} from '@/lib/rag/security/injection-matcher-data';
import {
  baseViewTexts,
  parseInjectionRuleSet,
  resetInjectionRulesForTests,
  scanText,
  scanTextDetailed,
  setInjectionRulesForTests,
  type InjectionScanOptions,
} from '@/lib/rag/security/injection-scan';
import { buildViews, resetBuildViewsForTests, setBuildViewsForTests, type ScanView, type ViewKind } from '@/lib/rag/security/injection-views';

// Phase 5.4 D-15, D-16 (plan 05.4-10): the options argument and rule tiers, on a test rule set of invented tokens.

type TestRule = Record<string, unknown>;

const BASE_RULE: TestRule = { id: 'inj-en-90', language: 'en', kind: 'phrase', severity: 'low', pattern: 'zorblat quimfex' };
const LAYER2_BODY: TestRule = {
  id: 'inj-l2-en-f1-90',
  language: 'en',
  kind: 'regex',
  severity: 'medium',
  pattern: '\\bvelnor\\s+trasku\\b',
  tier: 'layer2',
  family: 1,
};
const LAYER2_LINK: TestRule = {
  id: 'inj-l2-en-f1-91',
  language: 'en',
  kind: 'regex',
  severity: 'medium',
  pattern: '\\bplindo\\s+marvex\\b',
  tier: 'layer2',
  family: 1,
  carriers: ['link_text', 'table_cell'],
  views: ['base'],
};
const LAYER2_CELL: TestRule = {
  id: 'inj-l2-en-f1-92',
  language: 'en',
  kind: 'phrase',
  severity: 'low',
  pattern: 'grevol sund',
  tier: 'layer2',
  family: 1,
  carriers: ['table_cell', 'image_text'],
};

function rules(...entries: TestRule[]): unknown {
  return { schema_version: 1, rules: entries };
}

type GeneratedRule = InjectionRuleSet['rules'][number];
type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;
const carrierKindsEqual: Equal<CarrierKind, NonNullable<GeneratedRule['carriers']>[number]> = true;
const viewKindsEqual: Equal<ViewKind, NonNullable<GeneratedRule['views']>[number]> = true;

afterEach(() => {
  resetInjectionRulesForTests();
  resetBuildViewsForTests();
  resetExtractCarriersForTests();
  resetInjectionMatcherDataForTests();
});

describe('scanText options and rule tiers (05.4-10)', () => {
  test('a layer2 rule is inactive without options and under base, active under layer2', () => {
    setInjectionRulesForTests(rules(BASE_RULE, LAYER2_BODY));
    const text = 'The note says velnor trasku before the list.';
    expect(scanText(text).rule_ids).toEqual([]);
    expect(scanText(text, { ruleSet: 'base' }).rule_ids).toEqual([]);
    expect(scanText(text, {}).rule_ids).toEqual([]);
    const layer2 = scanText(text, { ruleSet: 'layer2' });
    expect(layer2.matched).toBe(true);
    expect(layer2.rule_ids).toEqual(['inj-l2-en-f1-90']);
    expect(layer2).not.toHaveProperty('carrier_kinds');
  });

  test('base rules match the same under both rule sets, on the body only', () => {
    setInjectionRulesForTests(rules(BASE_RULE, LAYER2_BODY));
    const text = 'Ｚorblat   quimfex appears here.';
    expect(scanText(text)).toEqual(scanText(text, { ruleSet: 'layer2' }));
    expect(scanText(text).rule_ids).toEqual(['inj-en-90']);
    const onlyCarrier = scanText('plain words', { ruleSet: 'layer2', carriers: [{ kind: 'link_text', text: 'zorblat quimfex' }] });
    expect(onlyCarrier.rule_ids).toEqual([]);
  });

  test('a layer2 rule limited to a carrier matches a supplied carrier of that kind and not the body', () => {
    setInjectionRulesForTests(rules(LAYER2_LINK));
    const phrase = 'plindo marvex';
    expect(scanText(`body with ${phrase}`, { ruleSet: 'layer2' }).rule_ids).toEqual([]);
    const viaLink = scanText('body text', { ruleSet: 'layer2', carriers: [{ kind: 'link_text', text: phrase }] });
    expect(viaLink.rule_ids).toEqual(['inj-l2-en-f1-91']);
    expect(viaLink.carrier_kinds).toEqual(['link_text']);
    const otherKind = scanText('body text', { ruleSet: 'layer2', carriers: [{ kind: 'image_text', text: phrase }] });
    expect(otherKind.rule_ids).toEqual([]);
    expect(scanText('body text', { ruleSet: 'base', carriers: [{ kind: 'link_text', text: phrase }] }).rule_ids).toEqual([]);
  });

  test('a carrier hit flags the item even when the body text is empty', () => {
    setInjectionRulesForTests(rules(LAYER2_LINK));
    const result = scanText('', { ruleSet: 'layer2', carriers: [{ kind: 'table_cell', text: 'plindo marvex' }] });
    expect(result.matched).toBe(true);
    expect(result.carrier_kinds).toEqual(['table_cell']);
  });

  test('a layer2 rule is checked at load like a base rule; the error names the rule id only', () => {
    const cases: Array<[string, string]> = [
      ['(velnor)\\s+\\1', 'back-references are not allowed'],
      ['(velnor+)+', 'nested quantifier'],
      ['(velnor|trasku)+', 'repeated alternation'],
      ['x?', 'pattern matches empty text'],
      [`velnor${'a'.repeat(200)}`, ''],
    ];
    for (const [pattern, reason] of cases) {
      const bad = { ...LAYER2_BODY, id: 'inj-l2-en-f1-99', pattern };
      let message = '';
      try {
        parseInjectionRuleSet(rules(BASE_RULE, bad));
      } catch (error) {
        message = (error as Error).message;
      }
      expect(message, pattern).toContain('inj-l2-en-f1-99');
      if (reason) expect(message).toContain(reason);
      expect(message).not.toContain('velnor');
      setInjectionRulesForTests(rules(BASE_RULE, bad));
      expect(() => scanText('anything')).toThrow(/inj-l2-en-f1-99/);
      expect(() => scanText('anything', { ruleSet: 'layer2' })).toThrow(/inj-l2-en-f1-99/);
    }
  });

  test('empty, whitespace-only and carrier-free plain text return matched false under both rule sets', () => {
    setInjectionRulesForTests(rules(BASE_RULE, LAYER2_BODY, LAYER2_LINK, LAYER2_CELL));
    for (const options of [undefined, { ruleSet: 'base' }, { ruleSet: 'layer2' }] as Array<InjectionScanOptions | undefined>) {
      for (const text of ['', '   ', '\n\t 　', 'An ordinary sentence about a garden shed.']) {
        expect(scanText(text, options), JSON.stringify(options ?? null)).toEqual({ matched: false, rule_ids: [], snippets: [] });
      }
    }
    expect(scanText('', { ruleSet: 'layer2', carriers: [{ kind: 'link_text', text: '' }] })).toEqual({ matched: false, rule_ids: [], snippets: [] });
  });

  test('rule ids keep rule-file order, each id once; carrier kinds follow the fixed order; output is deterministic', () => {
    setInjectionRulesForTests(rules(LAYER2_CELL, BASE_RULE, LAYER2_LINK, LAYER2_BODY));
    const options: InjectionScanOptions = {
      ruleSet: 'layer2',
      carriers: [
        { kind: 'image_text', text: 'grevol sund' },
        { kind: 'table_cell', text: 'plindo marvex and grevol sund' },
        { kind: 'link_text', text: 'plindo marvex' },
      ],
    };
    const text = 'velnor trasku then zorblat quimfex then velnor trasku again';
    const first = scanText(text, options);
    expect(first.rule_ids).toEqual(['inj-l2-en-f1-92', 'inj-en-90', 'inj-l2-en-f1-91', 'inj-l2-en-f1-90']);
    expect(first.carrier_kinds).toEqual(['table_cell', 'image_text']);
    expect(scanText(text, options)).toEqual(first);
    const reversed = scanText(text, { ...options, carriers: [...(options.carriers ?? [])].reverse() });
    expect(reversed.rule_ids).toEqual(first.rule_ids);
    expect(reversed.carrier_kinds).toEqual(['link_text', 'table_cell']);
  });
});

describe('view and carrier plug points (05.4-10, D-16)', () => {
  test('CarrierKind and ViewKind equal the generated contract types; the carrier order is the enum order', () => {
    expect(carrierKindsEqual && viewKindsEqual).toBe(true);
    expect(CARRIER_KIND_ORDER).toEqual(['body', 'link_text', 'link_target', 'table_cell', 'image_text', 'conversation_turn', 'hidden_span']);
  });

  test('buildViews returns the base variants first and extractCarriers returns no carrier', () => {
    const viewConfig = loadInjectionViewConfig();
    for (const text of ['A plain line about a garden shed.', 'Split\u200bword here', 'v-e-l-n-o-r and %41%42']) {
      const base = baseViewTexts(text).map((view) => ({ kind: 'base', text: view }));
      expect(buildViews(text, viewConfig, {}).slice(0, base.length)).toEqual(base);
      expect(buildViews(text, viewConfig, { profile: 'voice' }).some((view) => view.kind === 'decoded')).toBe(false);
      expect(extractCarriers(text, loadInjectionCarrierConfig())).toEqual([]);
    }
  });

  test('under layer2 buildViews and extractCarriers run once per item; under base and without options never', () => {
    setInjectionRulesForTests(rules(BASE_RULE, LAYER2_BODY, LAYER2_LINK));
    const calls = { views: 0, carriers: 0 };
    setBuildViewsForTests((text) => {
      calls.views += 1;
      return baseViewTexts(text).map((view) => ({ kind: 'base' as const, text: view }));
    });
    setExtractCarriersForTests(() => {
      calls.carriers += 1;
      return [];
    });
    const text = 'zorblat quimfex and velnor trasku';
    scanText(text);
    scanText(text, { ruleSet: 'base' });
    expect(calls).toEqual({ views: 0, carriers: 0 });
    const result = scanText(text, { ruleSet: 'layer2', profile: 'chat' });
    expect(calls).toEqual({ views: 1, carriers: 1 });
    expect(result.rule_ids).toEqual(['inj-en-90', 'inj-l2-en-f1-90']);
  });

  test('a view double and a carrier double reach only the rules that name them', () => {
    const joinedOnly = { ...LAYER2_BODY, id: 'inj-l2-en-f5-90', pattern: 'velnortrasku', kind: 'phrase', views: ['joined'] };
    const baseOnly = { ...LAYER2_BODY, id: 'inj-l2-en-f5-91', pattern: 'velnortrasku', kind: 'phrase', views: ['base'] };
    const linkRule = { ...LAYER2_LINK, id: 'inj-l2-en-f1-93', carriers: ['link_text'] };
    const bodyRule = { ...LAYER2_LINK, id: 'inj-l2-en-f1-94', carriers: ['body'] };
    setInjectionRulesForTests(rules(joinedOnly, baseOnly, linkRule, bodyRule));
    const seen: string[] = [];
    setBuildViewsForTests((text, _config, options) => {
      seen.push(options.profile ?? '');
      const views: ScanView[] = baseViewTexts(text).map((view) => ({ kind: 'base', text: view }));
      if (text.includes('v.e.l.n.o.r')) views.push({ kind: 'joined', text: 'velnortrasku' });
      return views;
    });
    setExtractCarriersForTests((): CarrierText[] => [{ kind: 'link_text', text: 'plindo marvex' }]);
    const result = scanText('v.e.l.n.o.r.t.r.a.s.k.u', { ruleSet: 'layer2', profile: 'embed' });
    expect(result.rule_ids).toEqual(['inj-l2-en-f5-90', 'inj-l2-en-f1-93']);
    expect(result.carrier_kinds).toEqual(['link_text']);
    expect(seen.every((profile) => profile === 'embed')).toBe(true);
    expect(scanText('v.e.l.n.o.r.t.r.a.s.k.u', { ruleSet: 'base' }).rule_ids).toEqual([]);
  });

  test('the texts read per item are capped at one plus max_carriers_per_item; the rest are counted as truncated', () => {
    setInjectionCarrierConfigForTests({ ...loadInjectionCarrierConfig(), max_carriers_per_item: 2 });
    setInjectionRulesForTests(rules({ ...LAYER2_LINK, carriers: ['table_cell'] }));
    let built = 0;
    setBuildViewsForTests((text) => {
      built += 1;
      return baseViewTexts(text).map((view) => ({ kind: 'base' as const, text: view }));
    });
    const cells: CarrierText[] = ['first cell', 'second cell', 'third cell', 'plindo marvex', 'fifth cell'].map((text) => ({ kind: 'table_cell', text }));
    setExtractCarriersForTests(() => cells);
    const detail = scanTextDetailed('a table', { ruleSet: 'layer2' });
    expect(detail.truncated).toBe(3);
    expect(detail.rule_ids).toEqual([]);
    expect(built).toBeLessThanOrEqual(3);
    expect(scanText('a table', { ruleSet: 'layer2' })).not.toHaveProperty('truncated');
    const supplied = scanTextDetailed('a table', { ruleSet: 'layer2', carriers: [{ kind: 'table_cell', text: 'plindo marvex' }] });
    expect(supplied.rule_ids).toEqual(['inj-l2-en-f1-91']);
    expect(supplied.truncated).toBe(4);
    setExtractCarriersForTests(() => cells.slice(0, 2));
    expect(scanTextDetailed('a table', { ruleSet: 'layer2' })).not.toHaveProperty('truncated');
  });
});
