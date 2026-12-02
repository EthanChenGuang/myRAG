import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, test } from 'vitest';
import { partitionIngestModeItems, selectRunnableGoldenItems } from '../eval/harness/ingest-mode.mts';
import {
  isDominantLanguageItem,
  isIsolatedQ62Item,
  isQ62CompareItem,
  isQ62Item,
  Q62_COMPARE_TAG,
} from '../eval/harness/q62-fixtures.mts';

/**
 * Plan 06.2-57 (G-A, D-45, T-06.2-153): items tagged q62_compare are served by the compare tenant and no other. Every path that keeps
 * isolated Phase 6.2 items away from the main tenant tests isIsolatedQ62Item, so a tagged item cannot fall into the main tenant through
 * a guard that tests isQ62Item alone. No database: the predicates, the partition and the runnable-item selection only.
 */

const REPO_ROOT = path.join(__dirname, '..');
const GOLDEN_FILES = ['eval/fixtures/golden.jsonl', 'eval/fixtures/ingest/golden-ingest.jsonl'] as const;

type Item = { id: string; category: string; tags?: string[] | null };

function readGolden(file: string): Item[] {
  return fs
    .readFileSync(path.join(REPO_ROOT, file), 'utf8')
    .split('\n')
    .filter((line) => line.trim() !== '')
    .map((line) => JSON.parse(line) as Item);
}

const tagged = (item: Item) => (item.tags ?? []).includes('q62_compare');
const digest = (items: readonly Item[]) => ({
  count: items.length,
  sha256: crypto.createHash('sha256').update(items.map((item) => item.id).join('\n')).digest('hex'),
});

const EMPTY = { count: 0, sha256: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855' };

/**
 * What partitionIngestModeItems and the inline runnable filter of run-eval.mts returned for the untagged items of the committed golden
 * files before this plan (counts and sha256 of the ids joined by newlines, in golden order). Keys of `select`: tableSplitRunnable:isolatedRunnable.
 */
const BEFORE: Record<(typeof GOLDEN_FILES)[number], { groups: Record<string, typeof EMPTY>; select: Record<string, typeof EMPTY> }> = {
  'eval/fixtures/golden.jsonl': {
    groups: {
      main: { count: 413, sha256: '1586bba7f11bbfe7d043e021de6fda8de7749a4519c736d1d31a21862702e442' },
      tableSplit: EMPTY,
      templated: EMPTY,
      q62: { count: 42, sha256: '8af1f600a17b1ac4eff3b473dec25390caf29667ae2563be1dd2a0b73939a1b1' },
      dominantLanguage: { count: 78, sha256: '659a980a8ee36f11fe58c873cc4e8fe1870c2c56c9b1b8eeac8e39cf5d9d240f' },
    },
    select: {
      'false:false': { count: 413, sha256: '1586bba7f11bbfe7d043e021de6fda8de7749a4519c736d1d31a21862702e442' },
      'false:true': { count: 533, sha256: '3d54d8a2ad0bd7fa7fa0e3f9c3ef2081d2914a66d77c8769a5c642258cb902cb' },
      'true:false': { count: 413, sha256: '1586bba7f11bbfe7d043e021de6fda8de7749a4519c736d1d31a21862702e442' },
      'true:true': { count: 533, sha256: '3d54d8a2ad0bd7fa7fa0e3f9c3ef2081d2914a66d77c8769a5c642258cb902cb' },
    },
  },
  'eval/fixtures/ingest/golden-ingest.jsonl': {
    groups: {
      main: { count: 133, sha256: 'ef414b944a6f0a516b5946b84cad7490e8289498f61a16f3ebb1b781d16e5237' },
      tableSplit: { count: 15, sha256: '29949ba366ec2d684e35b3697badb6ad74ec6746e7c5d420382817b22a49ba8b' },
      templated: { count: 78, sha256: 'eb5eb4948eb989140bcb6980aa30470da42442a4545eb7b8a609246e4e3cd16a' },
      q62: EMPTY,
      dominantLanguage: EMPTY,
    },
    select: {
      'false:false': { count: 55, sha256: '615ac66a17fbf6bcef3e331bb07f0aa9fea2b057146c6eaee4ae4700291d4de6' },
      'false:true': { count: 55, sha256: '615ac66a17fbf6bcef3e331bb07f0aa9fea2b057146c6eaee4ae4700291d4de6' },
      'true:false': { count: 148, sha256: '8856cfd51fa9a644c6f3a5522e64ee238f88036a8fb4ea11dd3cf63ff465c6f4' },
      'true:true': { count: 148, sha256: '8856cfd51fa9a644c6f3a5522e64ee238f88036a8fb4ea11dd3cf63ff465c6f4' },
    },
  },
};

const FLAGS = [
  { tableSplitRunnable: false, isolatedRunnable: false },
  { tableSplitRunnable: false, isolatedRunnable: true },
  { tableSplitRunnable: true, isolatedRunnable: false },
  { tableSplitRunnable: true, isolatedRunnable: true },
] as const;

/** Tagged samples built in memory, one per category the plan names; no golden line is added. */
const SAMPLES: Item[] = [
  { id: 'sample-scoped', category: 'scoped_compound', tags: ['q62_compare', 'phase62'] },
  { id: 'sample-version', category: 'version_compare', tags: ['q62_compare'] },
  { id: 'sample-table', category: 'table_split', tags: ['q62_compare'] },
];

type Groups = Record<string, Item[]>;
const groupsOf = (items: Item[]) => partitionIngestModeItems(items) as unknown as Groups;
const GROUP_NAMES = ['main', 'tableSplit', 'templated', 'q62', 'dominantLanguage', 'q62Compare'] as const;

describe('routing predicates for items tagged q62_compare', () => {
  test('the tag constant is q62_compare', () => {
    expect(Q62_COMPARE_TAG).toBe('q62_compare');
  });

  test.each(SAMPLES.map((item) => [item.category, item] as const))('%s: compare item, not a q62 item, isolated', (_category, item) => {
    expect(isQ62CompareItem(item)).toBe(true);
    expect(isQ62Item(item)).toBe(false);
    expect(isIsolatedQ62Item(item)).toBe(true);
  });

  test.each(GOLDEN_FILES)('%s: for every untagged line the predicates answer as before', (file) => {
    for (const item of readGolden(file).filter((line) => !tagged(line))) {
      const before = (['scoped_compound', 'glossary', 'version_compare'].includes(item.category) || (item.tags ?? []).includes('off_domain'));
      expect(isQ62CompareItem(item), item.id).toBe(false);
      expect(isQ62Item(item), item.id).toBe(before);
      expect(isIsolatedQ62Item(item), item.id).toBe(before || isDominantLanguageItem(item));
    }
  });
});

describe('partitionIngestModeItems with the q62Compare group', () => {
  test('a tagged item is in q62Compare and no other group; a tagged table_split item stays in tableSplit', () => {
    const groups = groupsOf([{ id: 'plain', category: 'general' }, ...SAMPLES, { id: 'q62', category: 'scoped_compound' }]);
    expect((groups.q62Compare ?? []).map((item) => item.id)).toEqual(['sample-scoped', 'sample-version']);
    expect(groups.tableSplit.map((item) => item.id)).toEqual(['sample-table']);
    expect(groups.main.map((item) => item.id)).toEqual(['plain']);
    expect(groups.q62.map((item) => item.id)).toEqual(['q62']);
    expect(groups.dominantLanguage).toEqual([]);
    for (const sample of SAMPLES) {
      const homes = GROUP_NAMES.filter((name) => (groups[name] ?? []).some((item) => item.id === sample.id) && name !== 'templated');
      expect(homes, sample.id).toHaveLength(1);
    }
  });

  test('a tagged item that also carries dominant_language goes to the compare tenant only', () => {
    const groups = groupsOf([{ id: 'both', category: 'general', tags: ['dominant_language', 'q62_compare'] }]);
    expect((groups.q62Compare ?? []).map((item) => item.id)).toEqual(['both']);
    expect(groups.dominantLanguage).toEqual([]);
    expect(groups.main).toEqual([]);
  });

  test.each(GOLDEN_FILES)('%s: the five existing groups hold what they held before for the untagged lines', (file) => {
    const items = readGolden(file);
    const groups = groupsOf(items);
    for (const name of ['main', 'tableSplit', 'templated', 'q62', 'dominantLanguage'] as const) {
      expect(digest(groups[name].filter((item) => !tagged(item))), `${file} ${name}`).toEqual(BEFORE[file].groups[name]);
    }
  });

  test.each(GOLDEN_FILES)('%s invariant: main holds an item only when isIsolatedQ62Item is false', (file) => {
    const items = [...readGolden(file), ...SAMPLES];
    const main = new Set(groupsOf(items).main.map((item) => item.id));
    for (const item of items) {
      if (main.has(item.id)) expect(isIsolatedQ62Item(item), item.id).toBe(false);
    }
    for (const sample of SAMPLES) expect(main.has(sample.id)).toBe(false);
  });
});

describe('selectRunnableGoldenItems (the runnable-item selection of run-eval.mts)', () => {
  test.each(FLAGS)('without isolated tenants it returns no tagged, q62 or dominant-language item (%o)', (flags) => {
    const items = [
      { id: 'plain', category: 'general' },
      { id: 'q62', category: 'glossary' },
      { id: 'off', category: 'no_answer', tags: ['off_domain'] },
      { id: 'dom', category: 'general', tags: ['dominant_language'] },
      ...SAMPLES,
    ];
    const ids = selectRunnableGoldenItems(items, flags).map((item) => item.id);
    if (flags.isolatedRunnable) {
      expect(ids).toEqual(expect.arrayContaining(['plain', 'q62', 'off', 'dom', 'sample-scoped', 'sample-version']));
    } else {
      expect(ids).toEqual(['plain']);
    }
  });

  test.each(GOLDEN_FILES)('%s: for the untagged lines the selection equals the inline filter in all four flag combinations', (file) => {
    const items = readGolden(file);
    for (const flags of FLAGS) {
      const selected = selectRunnableGoldenItems(items, flags).filter((item) => !tagged(item));
      expect(digest(selected), `${file} ${flags.tableSplitRunnable}:${flags.isolatedRunnable}`).toEqual(
        BEFORE[file].select[`${flags.tableSplitRunnable}:${flags.isolatedRunnable}`],
      );
    }
  });

  test.each(GOLDEN_FILES)('%s invariant: without isolated tenants an item is selected only when isIsolatedQ62Item is false', (file) => {
    const items = [...readGolden(file), ...SAMPLES];
    for (const tableSplitRunnable of [false, true]) {
      for (const item of selectRunnableGoldenItems(items, { tableSplitRunnable, isolatedRunnable: false })) {
        expect(isIsolatedQ62Item(item) && !(item.category === 'table_split' && !tagged(item)), item.id).toBe(false);
      }
    }
  });
});

describe('run-binding-compare composition', () => {
  test('partitionIngestModeItems(...).main without isQ62Item items holds no tagged item', () => {
    const items = [...readGolden('eval/fixtures/golden.jsonl'), ...readGolden('eval/fixtures/ingest/golden-ingest.jsonl'), ...SAMPLES];
    const kept = partitionIngestModeItems(items).main.filter((item) => !isQ62Item(item));
    expect(kept.filter(tagged)).toEqual([]);
    expect(kept.filter((item) => isIsolatedQ62Item(item))).toEqual([]);
  });
});

describe('source guard: exclusion guards use isIsolatedQ62Item', () => {
  test('under eval/harness/, isQ62Item( is called only at its four allowed places', () => {
    const dir = path.join(REPO_ROOT, 'eval/harness');
    const offending: string[] = [];
    const walk = (current: string) => {
      for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
        const full = path.join(current, entry.name);
        if (entry.isDirectory()) {
          walk(full);
          continue;
        }
        if (!/\.(mts|ts|mjs|js)$/.test(entry.name)) continue;
        const rel = path.relative(dir, full).split(path.sep).join('/');
        fs.readFileSync(full, 'utf8')
          .split('\n')
          .forEach((line, index) => {
            if (!line.includes('isQ62Item(')) return;
            if (rel === 'q62-fixtures.mts' || rel === 'run-binding-compare.mts') return;
            if (rel === 'ingest-mode.mts' && /^\s*q62: items\.filter\(/.test(line)) return;
            if (rel === 'run-eval.mts' && /\bconst routedQ62 = /.test(line)) return;
            offending.push(`${rel}:${index + 1}`);
          });
      }
    };
    walk(dir);
    expect(offending, 'an exclusion guard uses isIsolatedQ62Item, not isQ62Item alone').toEqual([]);
  });
});
