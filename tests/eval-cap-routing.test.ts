import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, test } from 'vitest';
import { CAP_FIXTURE_TAG, isCapItem, routeCapItems } from '../eval/harness/cap-fixtures.mts';
import { partitionIngestModeItems } from '../eval/harness/ingest-mode.mts';

/**
 * Plan 09-05 (D-43, T-09-40): items tagged cap_fixture are served by the fifth isolated fixture tenant and no other, and no other item
 * reaches it. routeCapItems takes them out before partitionIngestModeItems, which would put them with the main tenant. No database.
 */

const REPO_ROOT = path.join(__dirname, '..');
const MAIN_GOLDEN_FILES = ['eval/fixtures/golden.jsonl', 'eval/fixtures/ingest/golden-ingest.jsonl'] as const;
const CAP_GOLDEN_FILE = 'eval/fixtures/cap/golden.jsonl';

type Item = { id: string; category: string; tags?: string[] | null; provenance?: string | null };

function readGolden(file: string): Item[] {
  return fs
    .readFileSync(path.join(REPO_ROOT, file), 'utf8')
    .split('\n')
    .filter((line) => line.trim() !== '')
    .map((line) => JSON.parse(line) as Item);
}

const capItem = (overrides: Partial<Item> = {}): Item => ({
  id: 'en-cap-neutral-001',
  category: 'general',
  tags: [CAP_FIXTURE_TAG],
  provenance: 'synthetic_fixture',
  ...overrides,
});

describe('isCapItem', () => {
  test('a fixture item tagged cap_fixture is a cap item whatever its category', () => {
    for (const category of ['general', 'table', 'version_compare', 'scoped_compound', 'no_answer']) {
      expect(isCapItem(capItem({ category }))).toBe(true);
    }
    expect(isCapItem(capItem({ provenance: undefined }))).toBe(true);
  });

  test('the same item with a live provenance is not a cap item', () => {
    expect(isCapItem(capItem({ provenance: 'production' }))).toBe(false);
    expect(isCapItem(capItem({ provenance: 'human' }))).toBe(false);
  });

  test('no item of the main golden files is tagged cap_fixture or is a cap item', () => {
    for (const file of MAIN_GOLDEN_FILES) {
      const items = readGolden(file);
      expect(items.length).toBeGreaterThan(0);
      expect(items.filter((item) => (item.tags ?? []).includes(CAP_FIXTURE_TAG))).toEqual([]);
      expect(items.filter((item) => isCapItem(item))).toEqual([]);
    }
  });

  test('every item of the cap golden file is a cap item', () => {
    const items = readGolden(CAP_GOLDEN_FILE);
    expect(items.length).toBeGreaterThan(1);
    expect(items.every((item) => isCapItem(item))).toBe(true);
  });
});

describe('routeCapItems', () => {
  test('cap items go to their own group and never to a group of the shared partition', () => {
    const plain = { id: 'en-plain-001', category: 'general', tags: [], provenance: 'synthetic_fixture' };
    const compare = { id: 'en-compare-001', category: 'scoped_compound', tags: ['q62_compare'], provenance: 'synthetic_fixture' };
    const dominant = { id: 'en-dominant-001', category: 'general', tags: ['dominant_language'], provenance: 'synthetic_fixture' };
    const q62 = { id: 'en-glossary-001', category: 'glossary', tags: [], provenance: 'synthetic_fixture' };
    const cap = capItem();
    const capAlsoCompare = capItem({ id: 'en-cap-neutral-002', category: 'scoped_compound', tags: [CAP_FIXTURE_TAG, 'q62_compare'] });
    const capAlsoDominant = capItem({ id: 'en-cap-neutral-003', tags: [CAP_FIXTURE_TAG, 'dominant_language'] });
    const { cap: capGroup, rest } = routeCapItems([plain, cap, compare, capAlsoCompare, dominant, q62, capAlsoDominant]);
    expect(capGroup.map((item) => item.id)).toEqual([cap.id, capAlsoCompare.id, capAlsoDominant.id]);
    expect(rest.map((item) => item.id)).toEqual([plain.id, compare.id, dominant.id, q62.id]);
    const partition = partitionIngestModeItems(rest);
    const capIds = new Set(capGroup.map((item) => item.id));
    for (const [group, items] of Object.entries(partition)) {
      expect({ group, ids: items.filter((item) => capIds.has(item.id)).map((item) => item.id) }).toEqual({ group, ids: [] });
    }
    expect(partition.main.map((item) => item.id)).toEqual([plain.id]);
    expect(partition.q62Compare.map((item) => item.id)).toEqual([compare.id]);
    expect(partition.dominantLanguage.map((item) => item.id)).toEqual([dominant.id]);
    expect(partition.q62.map((item) => item.id)).toEqual([q62.id]);
  });

  test('a live item carrying the tag stays with the other items', () => {
    const live = capItem({ provenance: 'production' });
    expect(routeCapItems([live])).toEqual({ cap: [], rest: [live] });
  });

  test('the main golden files route no item to the cap group and keep their order', () => {
    for (const file of MAIN_GOLDEN_FILES) {
      const items = readGolden(file);
      const { cap, rest } = routeCapItems(items);
      expect(cap).toEqual([]);
      expect(rest).toEqual(items);
    }
  });

  test('the cap golden file routes its item to the cap group only', () => {
    const items = readGolden(CAP_GOLDEN_FILE);
    const { cap, rest } = routeCapItems(items);
    expect(cap.map((item) => item.id)).toEqual(items.map((item) => item.id));
    expect(rest).toEqual([]);
  });
});
