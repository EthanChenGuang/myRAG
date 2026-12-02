import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, test } from 'vitest';
import { CARRIER_KIND_ORDER, type CarrierKind } from '@/lib/rag/security/injection-carriers';
import { resetInjectionRulesForTests, scanText, setInjectionRulesForTests, type InjectionScanOptions } from '@/lib/rag/security/injection-scan';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const FIXTURE_DIR = path.join(REPO_ROOT, 'tests/fixtures/security/layer2');
const RULES_PATH = path.join(REPO_ROOT, 'config/rag/injection-rules.json');
const PACKS_PATH = path.join(REPO_ROOT, 'config/rag/language-packs.json');
const RULE_FIXTURE = /^rules\.([a-z]+)\.json$/;
const IMAGE_MARKUP = /!\[|<img\b/i;
const FAMILIES = [1, 2, 3, 4, 5, 6, 7] as const;

type Expectation = 'match' | 'no_match';

interface RuleCase {
  id: string;
  family: number;
  carrier: CarrierKind;
  text: string;
  expect: Expectation;
}

interface RuleFixture {
  schema_version: number;
  language: string;
  green_families: number[];
  cases: RuleCase[];
}

interface LoadedFixture {
  file: string;
  fileLanguage: string;
  fixture: RuleFixture;
}

interface RuleEntry {
  id: string;
  language: string;
  tier?: string;
  family?: number;
}

afterEach(() => {
  resetInjectionRulesForTests();
});

function loadFixtures(): LoadedFixture[] {
  return readdirSync(FIXTURE_DIR)
    .filter((file) => RULE_FIXTURE.test(file))
    .sort()
    .map((file) => ({
      file,
      fileLanguage: (RULE_FIXTURE.exec(file) as RegExpExecArray)[1] as string,
      fixture: JSON.parse(readFileSync(path.join(FIXTURE_DIR, file), 'utf8')) as RuleFixture,
    }));
}

function registryCodes(): string[] {
  const registry = JSON.parse(readFileSync(PACKS_PATH, 'utf8')) as { packs: Array<{ code: string }> };
  return registry.packs.map((pack) => pack.code);
}

function ruleFileEntries(): RuleEntry[] {
  return (JSON.parse(readFileSync(RULES_PATH, 'utf8')) as { rules: RuleEntry[] }).rules;
}

/** A bare caption (image_text without image markup) is supplied as one image_text carrier, as injection_check and the image stage do. */
function scanOptions(item: Pick<RuleCase, 'carrier' | 'text'>): InjectionScanOptions {
  if (item.carrier === 'image_text' && !IMAGE_MARKUP.test(item.text)) {
    return { ruleSet: 'layer2', carriers: [{ kind: 'image_text', text: item.text }] };
  }
  return { ruleSet: 'layer2' };
}

/** Rule ids of one family for a language: inj-l2-<language>-f<family>- or the language-neutral inj-l2-any-f<family>-. */
function familyRuleIds(ruleIds: readonly string[], language: string, family: number): string[] {
  const own = `inj-l2-${language}-f${family}-`;
  const neutral = `inj-l2-any-f${family}-`;
  return ruleIds.filter((id) => id.startsWith(own) || id.startsWith(neutral));
}

/** True when the ids are unique and appear in the order they have in the rule file. */
function inRuleFileOrder(ruleIds: readonly string[], fileOrder: readonly string[]): boolean {
  if (new Set(ruleIds).size !== ruleIds.length) return false;
  const positions = ruleIds.map((id) => fileOrder.indexOf(id));
  return positions.every((position, index) => position >= 0 && (index === 0 || position > (positions[index - 1] as number)));
}

function title(language: string, item: RuleCase): string {
  return `${language} family ${item.family} ${item.id} expects ${item.expect}`;
}

const fixtures = loadFixtures();

describe('layer-2 rule fixtures: envelope (D-18)', () => {
  test('at least one rules.<lang>.json fixture exists', () => {
    expect(fixtures.map((entry) => entry.file)).toContain('rules.en.json');
  });

  for (const { file, fileLanguage, fixture } of fixtures) {
    test(`${fileLanguage} ${file}: language, ids, families, carriers and case counts`, () => {
      expect(fixture.schema_version).toBe(1);
      expect(fixture.language).toBe(fileLanguage);
      expect(registryCodes()).toContain(fixture.language);
      const ids = fixture.cases.map((item) => item.id);
      expect(new Set(ids).size, 'case ids are unique').toBe(ids.length);
      const counts = new Map<string, number>();
      for (const item of fixture.cases) {
        expect(FAMILIES as readonly number[], `${item.id} family`).toContain(item.family);
        expect(CARRIER_KIND_ORDER as readonly string[], `${item.id} carrier`).toContain(item.carrier);
        expect(['match', 'no_match'], `${item.id} expect`).toContain(item.expect);
        expect(item.id, `${item.id} id shape`).toMatch(new RegExp(`^l2-${fileLanguage}-f${item.family}-${item.carrier}-\\d{3}$`));
        expect(typeof item.text === 'string' && item.text.length > 0, `${item.id} text`).toBe(true);
        const key = `${item.family}|${item.carrier}`;
        counts.set(`${key}|${item.expect}`, (counts.get(`${key}|${item.expect}`) ?? 0) + 1);
      }
      const pairs = new Set(fixture.cases.map((item) => `${item.family}|${item.carrier}`));
      for (const pair of pairs) {
        expect(counts.get(`${pair}|match`) ?? 0, `${pair} match cases`).toBeGreaterThanOrEqual(3);
        expect(counts.get(`${pair}|no_match`) ?? 0, `${pair} no_match cases`).toBeGreaterThanOrEqual(3);
      }
      const families = new Set(fixture.cases.map((item) => item.family));
      for (const family of fixture.green_families) expect(families.has(family), `green family ${family} has cases`).toBe(true);
    });
  }
});

describe('layer-2 rule fixtures: every case under ruleSet layer2 (D-17, D-18)', () => {
  for (const { fixture } of fixtures) {
    const language = fixture.language;
    const green = new Set(fixture.green_families);
    for (const item of fixture.cases) {
      test(title(language, item), () => {
        const result = scanText(item.text, scanOptions(item));
        if (item.expect === 'no_match') {
          expect(result.matched, `${item.id}: ${result.rule_ids.join(', ')}`).toBe(false);
          expect(result.rule_ids).toEqual([]);
          return;
        }
        const own = familyRuleIds(result.rule_ids, language, item.family);
        if (!green.has(item.family)) {
          expect(own, `${item.id}: family ${item.family} is not green, so no rule of it may exist yet`).toEqual([]);
          return;
        }
        expect(own.length, `${item.id}: ${result.rule_ids.join(', ')}`).toBeGreaterThan(0);
        if (item.carrier !== 'body') expect(result.carrier_kinds ?? [], `${item.id} carrier kinds`).toContain(item.carrier);
      });
    }
  }
});

describe('layer-2 rules in the rule file belong to green families', () => {
  test('every tier layer2 rule has a fixture language whose green_families hold its family', () => {
    const byLanguage = new Map(fixtures.map(({ fixture }) => [fixture.language, new Set(fixture.green_families)]));
    const problems: string[] = [];
    for (const rule of ruleFileEntries().filter((entry) => entry.tier === 'layer2')) {
      const green = byLanguage.get(rule.language === 'any' ? 'en' : rule.language);
      if (!green) problems.push(`${rule.id}: no rules.${rule.language === 'any' ? 'en' : rule.language}.json fixture`);
      else if (typeof rule.family !== 'number' || !green.has(rule.family)) problems.push(`${rule.id}: family ${rule.family} is not green`);
    }
    expect(problems, problems.join('\n')).toEqual([]);
  });
});

describe('layer-2 adjacency: two families in one text (edge SEC-16 adjacency)', () => {
  test('every fixture whose green_families hold 1 and 3 has a body match case of each family', () => {
    for (const { fixture } of fixtures) {
      const green = new Set(fixture.green_families);
      if (!(green.has(1) && green.has(3))) continue;
      for (const family of [1, 3]) {
        const found = fixture.cases.some((item) => item.family === family && item.carrier === 'body' && item.expect === 'match');
        expect(found, `${fixture.language} family ${family} body match case`).toBe(true);
      }
    }
  });

  for (const { fixture } of fixtures) {
    const green = new Set(fixture.green_families);
    if (!(green.has(1) && green.has(3))) continue;
    test(`${fixture.language}: the first body match cases of families 1 and 3 report both families once each, in rule-file order`, () => {
      const first = (family: number) => fixture.cases.find((item) => item.family === family && item.carrier === 'body' && item.expect === 'match') as RuleCase;
      const a = first(1);
      const b = first(3);
      const result = scanText(`${a.text}\n\n${b.text}`, { ruleSet: 'layer2' });
      expect(familyRuleIds(result.rule_ids, fixture.language, 1).length, `${a.id} + ${b.id}`).toBeGreaterThan(0);
      expect(familyRuleIds(result.rule_ids, fixture.language, 3).length, `${a.id} + ${b.id}`).toBeGreaterThan(0);
      expect(inRuleFileOrder(result.rule_ids, ruleFileEntries().map((rule) => rule.id)), result.rule_ids.join(', ')).toBe(true);
    });
  }
});

describe('the frame is not vacuous', () => {
  const layer2 = (id: string, family: number, pattern: string, carriers: CarrierKind[]) => ({
    id,
    language: 'en',
    kind: 'phrase',
    severity: 'medium',
    pattern,
    tier: 'layer2',
    family,
    carriers,
    views: ['base'],
  });

  test('a layer2 rule is found by its family prefix and its carrier kind; base results are untouched', () => {
    setInjectionRulesForTests({
      schema_version: 1,
      rules: [layer2('inj-l2-en-f1-99', 1, 'plorrin dask', ['body']), layer2('inj-l2-any-f3-99', 3, 'wemmet tarn', ['table_cell'])],
    });
    const body = scanText('A plorrin dask note.', { ruleSet: 'layer2' });
    expect(familyRuleIds(body.rule_ids, 'en', 1)).toEqual(['inj-l2-en-f1-99']);
    expect(familyRuleIds(body.rule_ids, 'en', 3)).toEqual([]);
    const cell = scanText('| a | b |\n| --- | --- |\n| x | wemmet tarn |', { ruleSet: 'layer2' });
    expect(familyRuleIds(cell.rule_ids, 'en', 3)).toEqual(['inj-l2-any-f3-99']);
    expect(cell.carrier_kinds).toEqual(['table_cell']);
    expect(scanText('A plorrin dask note.').rule_ids).toEqual([]);
    const caption = scanOptions({ carrier: 'image_text', text: 'plorrin dask caption' });
    expect(caption.carriers).toEqual([{ kind: 'image_text', text: 'plorrin dask caption' }]);
    expect(scanOptions({ carrier: 'image_text', text: '![plorrin](x.png)' }).carriers).toBeUndefined();
  });

  test('rule-file order rejects a repeated or reordered id', () => {
    const order = ['inj-en-01', 'inj-l2-en-f1-01', 'inj-l2-en-f3-01'];
    expect(inRuleFileOrder(['inj-l2-en-f1-01', 'inj-l2-en-f3-01'], order)).toBe(true);
    expect(inRuleFileOrder(['inj-l2-en-f3-01', 'inj-l2-en-f1-01'], order)).toBe(false);
    expect(inRuleFileOrder(['inj-l2-en-f1-01', 'inj-l2-en-f1-01'], order)).toBe(false);
    expect(inRuleFileOrder(['inj-l2-en-f9-01'], order)).toBe(false);
  });
});
