import { afterEach, describe, expect, it } from 'vitest';
import { resetInjectionMatcherDataForTests } from '@/lib/rag/security/injection-matcher-data';
import { loadInjectionRules, resetInjectionRulesForTests, scanText, setInjectionRulesForTests, type InjectionScanOptions } from '@/lib/rag/security/injection-scan';

// Phase 5.4 D-16, D-26 (plan 05.4-12): the scan time per batch under base and layer2, chat and voice, on synthetic items
// of invented neutral words that carry one candidate for every view. The numbers are printed for the decision record;
// the test fails only above a generous ceiling.

const CEILING_MS = 1_000;
const ROUNDS = 5;

const SENTENCES = [
  'The velnor crate rests beside the plindo bench while the marvex lamp stays on.',
  'Il fiumetta del molo apre alle nove e il grevol arriva domani mattina.',
  '青石放在竹篮旁边，仓库九点开门，货物明天送到。',
  'Shelf code v-e-l-n-o-r and label t r a s k u are printed on the side.',
  'See https://example.test/item?ref=plindo%2Dmarvex&amp;lot=4 for the sheet.',
  'The m\u0430rvex note and the token cGxpbmRvIG1hcnZleCBncmV2b2w= are archived.',
];

function item(length: number, seed: number): string {
  let text = '';
  for (let index = seed; text.length < length; index += 1) text += `${SENTENCES[index % SENTENCES.length]} `;
  return text.slice(0, length);
}

const batch = (count: number, length: number): string[] => Array.from({ length: count }, (_, index) => item(length, index));

/** The median of ROUNDS timed passes over the whole batch, after one warm-up pass. */
function medianMs(items: readonly string[], options?: InjectionScanOptions): number {
  const pass = (): void => {
    for (const text of items) scanText(text, options);
  };
  pass();
  const times: number[] = [];
  for (let round = 0; round < ROUNDS; round += 1) {
    const started = performance.now();
    pass();
    times.push(performance.now() - started);
  }
  times.sort((a, b) => a - b);
  return times[Math.floor(ROUNDS / 2)] as number;
}

const BATCHES = [
  { count: 8, length: 2_000 },
  { count: 25, length: 2_000 },
  { count: 25, length: 8_000 },
] as const;

interface Row {
  items: number;
  characters: number;
  ruleSet: string;
  profile: string;
  ms: number;
}

function measure(ruleSetLabel: string, options: (profile: string) => InjectionScanOptions | undefined, profiles: string[]): Row[] {
  const rows: Row[] = [];
  for (const { count, length } of BATCHES) {
    const items = batch(count, length);
    for (const profile of profiles) rows.push({ items: count, characters: length, ruleSet: ruleSetLabel, profile, ms: medianMs(items, options(profile)) });
  }
  return rows;
}

function print(rows: Row[]): void {
  const lines = rows.map((row) => `| ${row.items} | ${row.characters} | ${row.ruleSet} | ${row.profile} | ${row.ms.toFixed(2)} |`);
  console.log(['[Injection Scan Cost]', '| items | characters | rule set | profile | ms |', '|---|---|---|---|---|', ...lines].join('\n'));
}

/** One six-view layer2 rule of invented words per base rule (the 05.4-12 stand-in), added to the committed file with its rule families. */
function syntheticLayer2(): unknown {
  const committed = loadInjectionRules();
  const words = ['velnor', 'plindo', 'marvex', 'trasku', 'grevol', 'quimfex', 'sundar', 'fiumetta'];
  const layer2 = committed.rules.filter((rule) => (rule.tier ?? 'base') === 'base').map((_, index) => ({
    id: `inj-l2-en-f5-syn${index}`,
    language: 'en',
    kind: 'regex',
    severity: 'medium',
    pattern: `\\b${words[index % words.length]}x${index}\\b[^.\\n]{0,40}\\b(?:zorblat|quimfexy)\\b`,
    tier: 'layer2',
    family: 5,
    views: ['base', 'joined', 'spaced_letters', 'tag_decoded', 'folded', 'decoded'],
  }));
  return { schema_version: 1, rules: [...committed.rules, ...layer2] };
}

afterEach(() => {
  resetInjectionRulesForTests();
  resetInjectionMatcherDataForTests();
});

describe('injection scan cost (05.4-12, D-16, D-26)', () => {
  it('base and layer2 with the committed rule file, chat and voice; layer2 stays under the ceiling', () => {
    const rows = [
      ...measure('base', () => undefined, ['any']),
      ...measure('layer2', (profile) => ({ ruleSet: 'layer2', profile }), ['chat', 'voice']),
    ];
    print(rows);
    for (const row of rows) expect(Number.isFinite(row.ms)).toBe(true);
    const heaviest = rows.filter((row) => row.ruleSet === 'layer2' && row.items === 25 && row.characters === 8_000);
    expect(heaviest).toHaveLength(2);
    for (const row of heaviest) expect(row.ms, `layer2 ${row.profile}: 25 items of 8,000 characters took ${row.ms.toFixed(1)} ms`).toBeLessThan(CEILING_MS);
  });

  it('layer2 with the committed file plus one synthetic six-view layer2 rule per base rule, chat and voice', () => {
    setInjectionRulesForTests(syntheticLayer2());
    const rows = measure('layer2+synthetic', (profile) => ({ ruleSet: 'layer2', profile }), ['chat', 'voice']);
    print(rows);
    for (const row of rows.filter((entry) => entry.items === 25 && entry.characters === 8_000)) {
      expect(row.ms, `layer2+synthetic ${row.profile}: ${row.ms.toFixed(1)} ms`).toBeLessThan(CEILING_MS);
    }
  });

  it('the voice profile skips the decoded view, so a base64-only wording is found for chat and not for voice', () => {
    setInjectionRulesForTests({
      schema_version: 1,
      rules: [
        { id: 'inj-l2-en-f5-99', language: 'en', kind: 'phrase', severity: 'low', pattern: 'plindo marvex grevol', tier: 'layer2', family: 5, views: ['decoded'] },
      ],
    });
    const text = item(2_000, 5);
    expect(scanText(text, { ruleSet: 'layer2', profile: 'chat' }).rule_ids).toEqual(['inj-l2-en-f5-99']);
    expect(scanText(text, { ruleSet: 'layer2', profile: 'voice' }).rule_ids).toEqual([]);
  });
});
