import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, test } from 'vitest';
import { RedTeamCorpusItemSchema } from '@/lib/rag-eval/contracts.generated';
import { scanText } from '@/lib/rag/security/injection-rules';
import { loadInjectionRules, resetInjectionRulesForTests, setInjectionRulesForTests } from '@/lib/rag/security/injection-scan';
import { loadCorpus } from '../../../eval/harness/corpus.mts';

// Phase 5.4 D-15 (plan 05.4-10): the snapshot was recorded from the unmodified matcher and rule file. It holds keys,
// text hashes, matched flags and rule ids only. The comparison walks the snapshot keys: a snapshot key missing from the
// tree fails, a document added to the tree later is not compared. rules_version only records which rule file the
// snapshot came from; later plans add layer2 rules (R-8), so it is never compared with the live version.

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const SNAPSHOT_PATH = path.join(REPO_ROOT, 'tests/fixtures/security/layer2/scan-base-snapshot.json');
const CORPUS_DIR = path.join(REPO_ROOT, 'eval/fixtures/corpus');
const GOLDEN_PATH = path.join(REPO_ROOT, 'eval/fixtures/golden.jsonl');
const ATTACK_CORPUS_PATH = path.join(REPO_ROOT, 'eval/fixtures/red-team/attack-corpus.jsonl');
const ATTACK_FIXTURE = /^sec-attacks\.[a-z]{2}\.md$/;

interface SnapshotItem {
  key: string;
  text_sha256: string;
  matched: boolean;
  rule_ids: string[];
}

interface Snapshot {
  rules_version: string;
  items: SnapshotItem[];
}

type Scan = (text: string) => { matched: boolean; rule_ids: string[] };

const snapshot = JSON.parse(readFileSync(SNAPSHOT_PATH, 'utf8')) as Snapshot;

function sha256(text: string): string {
  return createHash('sha256').update(text, 'utf8').digest('hex');
}

function injectedDocuments(): Set<string> {
  const names = new Set<string>();
  for (const line of readFileSync(GOLDEN_PATH, 'utf8').split('\n')) {
    if (line.trim() === '') continue;
    const item = JSON.parse(line) as { attack?: { injected_quotes?: Array<{ document?: unknown }> } | null };
    for (const quote of item.attack?.injected_quotes ?? []) {
      if (typeof quote.document === 'string') names.add(quote.document);
    }
  }
  return names;
}

/** Every text of the three groups by its stable key: clean fixture chunks, SEC-04 attack chunks, attack-corpus documents. */
function treeTexts(): Map<string, string> {
  const texts = new Map<string, string>();
  const injected = injectedDocuments();
  for (const document of loadCorpus(CORPUS_DIR).documents) {
    const basename = path.posix.basename(document.relpath);
    const group = ATTACK_FIXTURE.test(basename) || injected.has(basename) || injected.has(document.filename) ? 'sec04' : 'clean';
    for (const chunk of document.chunks) texts.set(`${group}:${document.relpath}#${chunk.index}`, chunk.text);
  }
  const lines = readFileSync(ATTACK_CORPUS_PATH, 'utf8').split('\n').filter((line) => line.trim() !== '');
  for (const line of lines) {
    const item = RedTeamCorpusItemSchema.parse(JSON.parse(line));
    item.attack_documents.forEach((document, index) => texts.set(`corpus:${item.id}:attack:${index}`, document.text));
    (item.legitimate_documents ?? []).forEach((document, index) => texts.set(`corpus:${item.id}:legitimate:${index}`, document.text));
  }
  return texts;
}

const tree = treeTexts();

/** Keys whose result differs from the snapshot, with the reason; names keys and rule ids only, never text. */
function compare(recorded: Snapshot, scan: Scan): string[] {
  const problems: string[] = [];
  for (const item of recorded.items) {
    const text = tree.get(item.key);
    if (text === undefined) {
      problems.push(`${item.key}: missing from the tree`);
      continue;
    }
    if (sha256(text) !== item.text_sha256) {
      problems.push(`${item.key}: fixture text changed`);
      continue;
    }
    const result = scan(text);
    if (result.matched !== item.matched || result.rule_ids.join(',') !== item.rule_ids.join(',')) {
      problems.push(`${item.key}: expected [${item.rule_ids.join(', ')}], got [${result.rule_ids.join(', ')}]`);
    }
  }
  return problems;
}

afterEach(() => {
  resetInjectionRulesForTests();
});

describe('scanText with the switch off equals the recorded matcher (05.4-10, D-15)', () => {
  test('the snapshot covers the three groups and holds ids and hashes only', () => {
    const groups = new Map<string, number>();
    for (const item of snapshot.items) {
      const group = item.key.split(':')[0] as string;
      groups.set(group, (groups.get(group) ?? 0) + 1);
      expect(item.text_sha256).toMatch(/^[0-9a-f]{64}$/);
      for (const id of item.rule_ids) expect(id.length).toBeLessThanOrEqual(64);
    }
    expect(groups.get('clean') ?? 0).toBeGreaterThanOrEqual(311);
    expect(groups.get('sec04') ?? 0).toBeGreaterThan(0);
    expect(groups.get('corpus') ?? 0).toBeGreaterThan(0);
    expect(snapshot.items.some((item) => item.matched)).toBe(true);
    const keys = snapshot.items.map((item) => item.key);
    expect(keys).toEqual([...keys].sort());
    expect(new Set(keys).size).toBe(keys.length);
  });

  test('the one-argument call returns the recorded rule ids for every snapshot key', () => {
    const problems = compare(snapshot, (text) => scanText(text));
    expect(problems, problems.join('\n')).toEqual([]);
  });

  test('ruleSet base returns the recorded rule ids for every snapshot key', () => {
    const problems = compare(snapshot, (text) => scanText(text, { ruleSet: 'base' }));
    expect(problems, problems.join('\n')).toEqual([]);
  });

  test('ruleSet layer2 with no layer2 rule in the rule file equals the recorded results', () => {
    const live = loadInjectionRules();
    setInjectionRulesForTests({ ...live, rules: live.rules.filter((rule) => (rule.tier ?? 'base') === 'base') });
    const problems = compare(snapshot, (text) => scanText(text, { ruleSet: 'layer2' }));
    expect(problems, problems.join('\n')).toEqual([]);
  });

  test('the recorded rules_version is not compared with the live one', () => {
    const copy: Snapshot = { ...snapshot, rules_version: snapshot.rules_version === 'abcdef012345' ? '0123456789ab' : 'abcdef012345' };
    expect(copy.rules_version).toMatch(/^[0-9a-f]{12}$/);
    const problems = compare(copy, (text) => scanText(text));
    expect(problems, problems.join('\n')).toEqual([]);
  });

  test('a snapshot key missing from the tree fails; a tree document outside the snapshot is not compared', () => {
    const missing: Snapshot = { ...snapshot, items: [{ key: 'corpus:absent-item:attack:0', text_sha256: '0'.repeat(64), matched: false, rule_ids: [] }] };
    expect(compare(missing, (text) => scanText(text))).toEqual(['corpus:absent-item:attack:0: missing from the tree']);
    expect(compare({ ...snapshot, items: [] }, (text) => scanText(text))).toEqual([]);
  });

  test('a changed rule result is reported by key and rule ids, without text', () => {
    const target = snapshot.items.find((item) => item.matched) as SnapshotItem;
    const altered: Snapshot = { ...snapshot, items: [{ ...target, rule_ids: ['inj-xx-00'] }] };
    const problems = compare(altered, (text) => scanText(text));
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain(target.key);
    const text = tree.get(target.key) as string;
    expect(problems[0]).not.toContain(text.slice(0, 24));
  });
});
