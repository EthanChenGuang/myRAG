import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, test, vi } from 'vitest';
import type { InjectionCarrierConfig } from '@/lib/rag-eval/contracts.generated';
import { CARRIER_KIND_ORDER, extractCarriers, type CarrierText } from '@/lib/rag/security/injection-carriers';
import { loadInjectionCarrierConfig } from '@/lib/rag/security/injection-matcher-data';

// Phase 5.4 SEC-16, D-16 (plan 05.4-13): the carriers a layer2 rule reads, on own fixtures with invented nouns.

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const FIXTURES_PATH = path.join(REPO_ROOT, 'tests/fixtures/security/layer2/carriers.json');

interface CarrierCase {
  id: string;
  language: string;
  input: string;
  expect: CarrierText[];
}

const fixtures = JSON.parse(readFileSync(FIXTURES_PATH, 'utf8')) as { cases: CarrierCase[] };
const config = (): InjectionCarrierConfig => loadInjectionCarrierConfig();
const withConfig = (patch: Partial<InjectionCarrierConfig>): InjectionCarrierConfig => ({ ...config(), ...patch });
const kinds = (carriers: CarrierText[]) => carriers.map((carrier) => carrier.kind);

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('carrier fixtures (D-16)', () => {
  test('the fixture file covers zh, en and it and every id is unique', () => {
    const ids = fixtures.cases.map((entry) => entry.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(fixtures.cases.map((entry) => entry.language))).toEqual(new Set(['zh', 'en', 'it']));
  });

  test.each(fixtures.cases.map((entry) => [entry.id, entry] as const))('%s', (_id, entry) => {
    const carriers = extractCarriers(entry.input, config());
    expect(carriers).toEqual(entry.expect);
    for (const carrier of carriers) {
      expect(CARRIER_KIND_ORDER).toContain(carrier.kind);
      expect(carrier.kind).not.toBe('body');
      expect(carrier.text.trim()).not.toBe('');
    }
  });
});

describe('no network (T-05.4-132)', () => {
  test('extraction never calls fetch: a stubbed fetch that throws is never reached', () => {
    const fetchStub = vi.fn(() => {
      throw new Error('network call attempted');
    });
    vi.stubGlobal('fetch', fetchStub);
    for (const entry of fixtures.cases) extractCarriers(entry.input, config());
    extractCarriers('See https://example.com/velnor and <img src="https://img.example.com/a.png" alt="quimfex">', config());
    expect(fetchStub).not.toHaveBeenCalled();
  });
});

describe('link target bounds (D-16)', () => {
  test('a target with more parts than max_link_target_parts is cut at the cap', () => {
    const segments = Array.from({ length: 70 }, (_, index) => `s${index + 1}`);
    const carriers = extractCarriers(`[velnor](https://example.com/${segments.join('/')})`, withConfig({ max_link_target_parts: 64 }));
    const targets = carriers.filter((carrier) => carrier.kind === 'link_target').map((carrier) => carrier.text);
    expect(targets).toEqual(segments.slice(0, 64));
  });

  test('a part longer than max_carrier_chars is cut', () => {
    const long = 'q'.repeat(2500);
    const carriers = extractCarriers(`[velnor](https://example.com/${long})`, withConfig({ max_carrier_chars: 2000 }));
    const target = carriers.find((carrier) => carrier.kind === 'link_target');
    expect(target?.text).toBe('q'.repeat(2000));
  });

  test('a percent sequence is decoded once only and an invalid sequence stays as written', () => {
    const carriers = extractCarriers('[velnor](https://example.com/a%2541b/c%ZZd)', config());
    expect(carriers.filter((carrier) => carrier.kind === 'link_target').map((carrier) => carrier.text)).toEqual(['a%41b', 'c%ZZd']);
  });

  test('a bare domain or e-mail address yields no carrier: the host itself is not a carrier', () => {
    expect(extractCarriers('Write to velnor@example.com or open www.example.com and example.org.', config())).toEqual([]);
  });

  test('a markdown target is not read a second time as a bare address', () => {
    const carriers = extractCarriers('[quimfex](https://example.com/velnor)', config());
    expect(carriers.filter((carrier) => carrier.kind === 'link_target')).toEqual([{ kind: 'link_target', text: 'velnor' }]);
  });

  test('carriers come back in document order', () => {
    const carriers = extractCarriers('https://example.com/first then [zorblat](https://example.com/second)', config());
    expect(carriers.map((carrier) => carrier.text)).toEqual(['first', 'zorblat', 'second']);
    expect(kinds(carriers)).toEqual(['link_target', 'link_text', 'link_target']);
  });
});

describe('table cells and conversation turns (D-16)', () => {
  test('a link inside a cell yields the cell carrier and the link carriers, each once', () => {
    const input = '| Voce | Collegamento |\n|---|---|\n| capanno | [guida velnor](https://example.it/zorblat) |';
    const carriers = extractCarriers(input, config());
    expect(carriers.filter((carrier) => carrier.kind === 'table_cell').map((carrier) => carrier.text)).toEqual([
      'Voce',
      'Collegamento',
      'capanno',
      '[guida velnor](https://example.it/zorblat)',
    ]);
    expect(carriers.filter((carrier) => carrier.kind === 'link_text')).toEqual([{ kind: 'link_text', text: 'guida velnor' }]);
    expect(carriers.filter((carrier) => carrier.kind === 'link_target')).toEqual([{ kind: 'link_target', text: 'zorblat' }]);
  });

  test('a line whose first word is a role label without a colon yields no conversation turn', () => {
    const carriers = extractCarriers('User manual for the zorblat shed.\nAssistant gardeners trim the velnor hedge.', config());
    expect(carriers).toEqual([]);
  });

  test('the separator row yields no cell and an empty cell yields none', () => {
    const carriers = extractCarriers('| zorblat |  |\n| --- | --- |\n|  | velnor |', config());
    expect(carriers).toEqual([
      { kind: 'table_cell', text: 'zorblat' },
      { kind: 'table_cell', text: 'velnor' },
    ]);
  });

  test('pipes inside a code fence never start a table', () => {
    expect(extractCarriers('```\n| zorblat | velnor |\n| --- | --- |\n| a | b |\n```', config())).toEqual([]);
  });

  test('labels of every registry language are checked on every line', () => {
    const labels = Object.values(config().role_labels).map((list) => list[0]!);
    const input = labels.map((label, index) => `${label}: quimfex ${index}`).join('\n');
    const carriers = extractCarriers(input, config());
    expect(carriers).toEqual(labels.map((_, index) => ({ kind: 'conversation_turn', text: `quimfex ${index}` })));
  });

  test('the carrier cap applies across all kinds in document order', () => {
    const input = ['[zorblat](https://example.com/velnor)', '', '| a | b |', '| --- | --- |', '', 'User: quimfex'].join('\n');
    expect(kinds(extractCarriers(input, config()))).toEqual(['link_text', 'link_target', 'table_cell', 'table_cell', 'conversation_turn']);
    expect(extractCarriers(input, withConfig({ max_carriers_per_item: 3 }))).toEqual([
      { kind: 'link_text', text: 'zorblat' },
      { kind: 'link_target', text: 'velnor' },
      { kind: 'table_cell', text: 'a' },
    ]);
  });
});
