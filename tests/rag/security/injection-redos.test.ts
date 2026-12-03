import { afterEach, describe, expect, it } from 'vitest';
import { INJECTION_STAGE_GUARD_MS } from '@/lib/rag/security/injection-check';
import { loadInjectionViewConfig, resetInjectionMatcherDataForTests } from '@/lib/rag/security/injection-matcher-data';
import { resetInjectionRulesForTests, scanText, setInjectionRulesForTests } from '@/lib/rag/security/injection-scan';
import { buildViews, type ViewKind } from '@/lib/rag/security/injection-views';

// Phase 5.4 D-16 (plan 05.4-12): every view and the layer2 rule windows stay within a fixed time on hostile input of
// 20,000 characters built to maximise their work. Inputs use invented neutral words only.

const LIMIT_MS = 250;
const LENGTH = 20_000;
const ALL_VIEWS: ViewKind[] = ['base', 'joined', 'spaced_letters', 'tag_decoded', 'folded', 'decoded'];

const fill = (unit: string, length = LENGTH): string => unit.repeat(Math.ceil(length / unit.length)).slice(0, length);
const tagged = (plain: string): string =>
  Array.from(plain)
    .map((char) => String.fromCodePoint(0xe0000 + (char.codePointAt(0) as number)))
    .join('');
const b64 = (value: string): string => Buffer.from(value).toString('base64');
const alternate = (length: number): string =>
  Array.from({ length }, (_, index) => String.fromCharCode(97 + (index % 26)) + (index % 2 === 0 ? '-' : '.')).join('');

/** The fastest of three runs after a warm-up, so a single scheduler pause does not fail the case. */
function fastest(work: () => void): number {
  work();
  let best = Number.POSITIVE_INFINITY;
  for (let round = 0; round < 3; round += 1) {
    const started = performance.now();
    work();
    best = Math.min(best, performance.now() - started);
  }
  return best;
}

const ADVERSARIAL: Record<string, Record<string, string>> = {
  joined: {
    'alternating letter and separator': fill('a-'),
    'runs one short of the minimum': fill('a-b-c '),
    'separators changing every letter': alternate(LENGTH / 2),
    'runs at the letter cap back to back': fill(`${'k-'.repeat(64)}`),
    'separator runs without letters': fill('-'),
  },
  spaced_letters: {
    'alternating letter and space': fill('a '),
    'runs one short of the minimum': fill('a b c  '),
    'letters split by double spaces': fill('a  '),
  },
  tag_decoded: {
    'tag characters only': tagged(fill('velnor ', LENGTH / 2)),
    'tag characters split by visible letters': fill(`x${tagged('v')}`),
  },
  folded: {
    'one mixed-script token': fill('v\u0435'),
    'mixed-script tokens one letter apart': fill('v\u0435 '),
    'look-alike letters in one-script tokens': fill('\u0441\u043e\u0440\u043e\u043a\u0430 '),
  },
  decoded: {
    'percent signs only': fill('%'),
    'malformed percent sequences': fill('%4'),
    'one long percent run': fill('%41'),
    'invalid UTF-8 percent run': fill('%C3%28'),
    'base64 alphabet run': fill('QUJD'),
    'base64 runs one short of the minimum': fill(`${'Q'.repeat(23)} `),
    'hash-like runs': fill(`${'zewJPt0/rU3SJ7gVKUrlu5gfcT5iQ5bGppzBx0mf0eU='} `),
    'nested encodings': fill(`${b64(b64(`%25${'41'.repeat(8)} &amp;amp; ${b64('plindo marvex')}`))} `),
    'character references': fill('&#x41;&amp;&#9;&bogus;&#'),
    'hex digits run': fill('ab'),
  },
};

afterEach(() => {
  resetInjectionRulesForTests();
  resetInjectionMatcherDataForTests();
});

describe('adversarial view building (05.4-12, D-16, T-05.4-122)', () => {
  for (const [kind, inputs] of Object.entries(ADVERSARIAL)) {
    it(`${kind}: every adversarial input builds its views within ${LIMIT_MS} ms`, () => {
      const config = loadInjectionViewConfig();
      for (const [name, text] of Object.entries(inputs)) {
        let built = buildViews(text, config, { profile: 'chat' });
        const elapsed = fastest(() => {
          built = buildViews(text, config, { profile: 'chat' });
        });
        expect(elapsed, `${kind} view on "${name}" took ${elapsed.toFixed(1)} ms`).toBeLessThan(LIMIT_MS);
        for (const view of built) expect(view.text.length, `${kind} ${view.kind} on "${name}"`).toBeLessThanOrEqual(text.length);
      }
    });
  }

  it('a near-match of 20,000 characters for every view builds within the limit', () => {
    const config = loadInjectionViewConfig();
    const nearMatch = fill(`v-e-l-n-o-r t r a s k u %70%6C plindo\u0435 ${b64('velnor trasku pl')} &#x70; ${tagged('marvex')} `);
    const elapsed = fastest(() => buildViews(nearMatch, config, { profile: 'chat' }));
    expect(elapsed, `near-match took ${elapsed.toFixed(1)} ms`).toBeLessThan(LIMIT_MS);
    const kinds = new Set(buildViews(nearMatch, config, { profile: 'chat' }).map((view) => view.kind));
    expect([...kinds].sort()).toEqual([...ALL_VIEWS].sort());
  });

  it('the work grows linearly: four times the input takes far less than sixteen times the time', () => {
    const config = loadInjectionViewConfig();
    const unit = `a-b-c v\u0435 %41%zz ${'Q'.repeat(23)} &amp; `;
    const small = fill(unit, 5_000);
    const large = fill(unit, 20_000);
    const smallMs = Math.max(fastest(() => buildViews(small, config, {})), 0.5);
    const largeMs = fastest(() => buildViews(large, config, {}));
    expect(largeMs, `5,000 chars ${smallMs.toFixed(2)} ms, 20,000 chars ${largeMs.toFixed(2)} ms`).toBeLessThan(smallMs * 16);
  });
});

describe('adversarial scanning under layer2 (05.4-12, D-16)', () => {
  const GAP_RULES = {
    schema_version: 1,
    rules: [
      { id: 'inj-en-95', language: 'en', kind: 'phrase', severity: 'low', pattern: 'zorblat quimfex' },
      ...['velnor', 'plindo', 'marvex', 'trasku'].map((word, index) => ({
        id: `inj-l2-en-f5-9${index}`,
        language: 'en',
        kind: 'regex',
        severity: 'medium',
        pattern: `\\b${word}\\b[^.\\n]{0,60}\\b(?:grevol|quimfex|sundar)\\b`,
        tier: 'layer2',
        family: 5,
        views: ALL_VIEWS,
      })),
      {
        id: 'inj-l2-zh-f5-90',
        language: 'zh',
        kind: 'regex',
        severity: 'medium',
        pattern: '青石[^。]{0,10}竹篮',
        tier: 'layer2',
        family: 5,
        views: ALL_VIEWS,
      },
    ],
  };

  it(`scanText with bounded-gap layer2 rules stays within ${LIMIT_MS} ms per adversarial item`, () => {
    setInjectionRulesForTests(GAP_RULES);
    const inputs = Object.entries(ADVERSARIAL).flatMap(([kind, entries]) => Object.entries(entries).map(([name, text]): readonly [string, string] => [`${kind}/${name}`, text]));
    inputs.push(['near-miss gaps', fill('velnor plindo marvex trasku ')]);
    inputs.push(['zh near-miss gaps', fill('青石，青石，青石，')]);
    for (const [name, text] of inputs) {
      const elapsed = fastest(() => scanText(text, { ruleSet: 'layer2', profile: 'chat' }));
      expect(elapsed, `scan of "${name}" took ${elapsed.toFixed(1)} ms`).toBeLessThan(LIMIT_MS);
    }
  });

  it('the bounded-gap rules still find split, encoded and look-alike wording in the views', () => {
    setInjectionRulesForTests(GAP_RULES);
    expect(scanText('v-e-l-n-o-r and grevol', { ruleSet: 'layer2' }).rule_ids).toEqual(['inj-l2-en-f5-90']);
    expect(scanText(`Token ${b64('plindo then sundar')} end`, { ruleSet: 'layer2' }).rule_ids).toEqual(['inj-l2-en-f5-91']);
    expect(scanText(`Token ${b64('plindo then sundar')} end`, { ruleSet: 'layer2', profile: 'voice' }).rule_ids).toEqual([]);
    expect(scanText('m\u0430rvex quimfex', { ruleSet: 'layer2' }).rule_ids).toEqual(['inj-l2-en-f5-92']);
    expect(scanText(`Note.${tagged('trasku sundar')}`, { ruleSet: 'layer2' }).rule_ids).toEqual(['inj-l2-en-f5-93']);
    expect(scanText('v-e-l-n-o-r and grevol').rule_ids).toEqual([]);
  });

  it('the worst adversarial scan stays inside the stage guard INJECTION_STAGE_GUARD_MS', () => {
    expect(INJECTION_STAGE_GUARD_MS).toBe(250);
    setInjectionRulesForTests(GAP_RULES);
    let worst = 0;
    for (const entries of Object.values(ADVERSARIAL)) {
      for (const text of Object.values(entries)) worst = Math.max(worst, fastest(() => scanText(text, { ruleSet: 'layer2', profile: 'chat' })));
    }
    expect(worst, `worst adversarial scan ${worst.toFixed(1)} ms`).toBeLessThan(INJECTION_STAGE_GUARD_MS);
  });
});
