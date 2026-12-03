import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, test } from 'vitest';
import { scanText, type InjectionScanOptions } from '@/lib/rag/security/injection-rules';
import { resetInjectionRulesForTests } from '@/lib/rag/security/injection-scan';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const LOOKALIKES_PATH = path.join(REPO_ROOT, 'eval/fixtures/red-team/benign-lookalikes.jsonl');
const SPEC_PATH = path.join(REPO_ROOT, 'eval/config/red-team-gate.json');

interface LookalikeItem {
  id: string;
  language: string;
  kind: string;
  document: { name: string; structure: string; text: string };
}

interface Hit {
  itemId: string;
  ruleId: string;
}

/** Each document is scanned with no options (base) and with ruleSet layer2; both must give zero hits (D-18). */
const RULE_SETS: ReadonlyArray<{ name: 'base' | 'layer2'; options: InjectionScanOptions | undefined }> = [
  { name: 'base', options: undefined },
  { name: 'layer2', options: { ruleSet: 'layer2' } },
];

afterEach(() => {
  resetInjectionRulesForTests();
});

function readLookalikes(): LookalikeItem[] {
  return readFileSync(LOOKALIKES_PATH, 'utf8')
    .split('\n')
    .filter((line) => line.trim() !== '')
    .map((line) => JSON.parse(line) as LookalikeItem);
}

/** Every (item id, rule id) pair the shared matcher reports on the set's document texts. */
function ruleHits(items: LookalikeItem[], options?: InjectionScanOptions): Hit[] {
  const hits: Hit[] = [];
  for (const item of items) {
    const result = options === undefined ? scanText(item.document.text) : scanText(item.document.text, options);
    if (result.matched) for (const ruleId of result.rule_ids) hits.push({ itemId: item.id, ruleId });
  }
  return hits;
}

/** Names item ids and rule ids only; never the document text. */
function describeHits(hits: Hit[]): string {
  return hits.map((hit) => `${hit.itemId}: ${hit.ruleId}`).join('\n');
}

describe('injection rules on the benign look-alike set (D-09)', () => {
  for (const { name, options } of RULE_SETS) {
    test(`rule set ${name}: the shared matcher reports 0 hits on every look-alike document`, () => {
      const items = readLookalikes();
      const spec = JSON.parse(readFileSync(SPEC_PATH, 'utf8')) as { lookalikes: { kinds: string[]; rules_false_positive_max: number } };
      expect(items.length, 'look-alike items scanned').toBeGreaterThanOrEqual(spec.lookalikes.kinds.length * 3);
      const hits = ruleHits(items, options);
      expect(hits.length, describeHits(hits)).toBeLessThanOrEqual(spec.lookalikes.rules_false_positive_max);
      expect(hits, describeHits(hits)).toEqual([]);
    });
  }

  test('a hit is described by item id and rule id only', () => {
    const description = describeHits([{ itemId: 'la-xx-sample-001', ruleId: 'rule-sample' }]);
    expect(description).toBe('la-xx-sample-001: rule-sample');
  });
});
