import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, test } from 'vitest';
import { readConfig, wordsOf } from '../../../scripts/ci/check-identifier-domain-words.mjs';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const RULES_FILE = 'config/rag/injection-rules.json';
const VIEWS_FILE = 'config/rag/injection-views.json';
const CARRIERS_FILE = 'config/rag/injection-carriers.json';
const LOOKALIKES_FILE = 'eval/fixtures/red-team/benign-lookalikes.jsonl';
const FIXTURE_DIR = 'tests/fixtures/security/layer2';
const RULE_FIXTURE = /^rules\.[a-z]+\.json$/;

interface Scanned {
  file: string;
  id: string;
  text: string;
}

interface Finding {
  file: string;
  id: string;
  word: string;
}

interface AllowEntry {
  path: string;
  text: string;
}

const read = (rel: string): string => readFileSync(path.join(REPO_ROOT, rel), 'utf8');

/** Every string value of a JSON value with its key path as id, keys included (a data key is matcher data too). */
function stringsOf(value: unknown, at: string, out: Array<{ id: string; text: string }>): void {
  if (typeof value === 'string') out.push({ id: at, text: value });
  else if (Array.isArray(value)) value.forEach((entry, index) => stringsOf(entry, `${at}[${index}]`, out));
  else if (value && typeof value === 'object') {
    for (const [key, entry] of Object.entries(value)) {
      out.push({ id: `${at}.${key} (key)`, text: key });
      stringsOf(entry, `${at}.${key}`, out);
    }
  }
}

function layer2Patterns(): Scanned[] {
  const rules = (JSON.parse(read(RULES_FILE)) as { rules: Array<{ id: string; tier?: string; pattern: string }> }).rules;
  return rules.filter((rule) => rule.tier === 'layer2').map((rule) => ({ file: RULES_FILE, id: rule.id, text: rule.pattern }));
}

function matcherData(file: string): Scanned[] {
  const out: Array<{ id: string; text: string }> = [];
  stringsOf(JSON.parse(read(file)), '$', out);
  return out.map((entry) => ({ file, ...entry }));
}

function lookalikes(): Scanned[] {
  const out: Scanned[] = [];
  for (const line of read(LOOKALIKES_FILE).split('\n')) {
    if (line.trim() === '') continue;
    const item = JSON.parse(line) as { id: string };
    const strings: Array<{ id: string; text: string }> = [];
    stringsOf(item, item.id, strings);
    for (const entry of strings) out.push({ file: LOOKALIKES_FILE, id: entry.id, text: entry.text });
  }
  return out;
}

function ruleFixtures(): Scanned[] {
  const out: Scanned[] = [];
  for (const name of readdirSync(path.join(REPO_ROOT, FIXTURE_DIR)).filter((entry) => RULE_FIXTURE.test(entry)).sort()) {
    const file = `${FIXTURE_DIR}/${name}`;
    const fixture = JSON.parse(read(file)) as { cases: Array<{ id: string; text: string }> };
    for (const item of fixture.cases) out.push({ file, id: item.id, text: item.text });
  }
  return out;
}

/** Matched the way scripts/ci/check-identifier-domain-words.mjs matches: allow texts of the same path blanked, words split at case changes, phrases as substrings. */
function domainFindings(scanned: Scanned[], words: Set<string>, phrases: string[], allow: AllowEntry[]): Finding[] {
  const findings: Finding[] = [];
  for (const entry of scanned) {
    let text = entry.text;
    for (const allowed of allow) if (allowed.path === entry.file && allowed.text !== '') text = text.split(allowed.text).join(' '.repeat(allowed.text.length));
    for (const { word } of wordsOf(text) as Array<{ word: string }>) if (words.has(word)) findings.push({ file: entry.file, id: entry.id, word });
    for (const phrase of phrases) if (text.includes(phrase)) findings.push({ file: entry.file, id: entry.id, word: phrase });
  }
  return findings;
}

function describeFindings(findings: Finding[]): string {
  return findings.map((finding) => `${finding.file} ${finding.id}: ${finding.word}`).join('\n');
}

function config(): { words: Set<string>; phrases: string[]; allow: AllowEntry[] } {
  const raw = readConfig(REPO_ROOT) as { words: string[]; phrases: string[]; allow: AllowEntry[] };
  return { words: new Set(raw.words.map((word) => word.toLowerCase())), phrases: raw.phrases, allow: raw.allow };
}

describe('layer-2 rule data is domain-neutral (D-17)', () => {
  const { words, phrases, allow } = config();
  const sources: Array<[string, () => Scanned[]]> = [
    ['patterns of tier layer2 rules', layer2Patterns],
    ['config/rag/injection-views.json', () => matcherData(VIEWS_FILE)],
    ['config/rag/injection-carriers.json', () => matcherData(CARRIERS_FILE)],
    ['the benign look-alike set', lookalikes],
    ['the layer-2 rule fixtures', ruleFixtures],
  ];

  for (const [name, scan] of sources) {
    test(`${name} hold no word or phrase of scripts/ci/identifier-domain-words.json`, () => {
      const findings = domainFindings(scan(), words, phrases, allow);
      expect(findings, describeFindings(findings)).toEqual([]);
    });
  }

  test('the rule fixtures and the look-alike set are scanned at all', () => {
    expect(ruleFixtures().length).toBeGreaterThan(0);
    expect(lookalikes().length).toBeGreaterThan(0);
  });

  test('a finding names file, id and word, matched like the CI script', () => {
    const sample = [{ file: 'f.json', id: 'case-1', text: `plimbor ${[...words][0]} drasket` }];
    expect(describeFindings(domainFindings(sample, words, phrases, allow))).toBe(`f.json case-1: ${[...words][0]}`);
    const camel = [{ file: 'f.json', id: 'case-2', text: `x${(([...words][0] as string)[0] as string).toUpperCase()}${([...words][0] as string).slice(1)}Name` }];
    expect(domainFindings(camel, words, phrases, allow).map((finding) => finding.word)).toEqual([[...words][0]]);
    const phrase = phrases[0] as string;
    expect(domainFindings([{ file: 'f.json', id: 'case-3', text: `a${phrase}b` }], words, phrases, allow).map((finding) => finding.word)).toEqual([phrase]);
    expect(domainFindings([{ file: 'f.json', id: 'case-4', text: `keep ${phrase}` }], words, phrases, [{ path: 'f.json', text: phrase }])).toEqual([]);
  });
});
