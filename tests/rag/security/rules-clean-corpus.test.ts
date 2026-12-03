import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, test } from 'vitest';
import { scanText, type InjectionScanOptions } from '@/lib/rag/security/injection-rules';
import { resetInjectionRulesForTests, setInjectionRulesForTests } from '@/lib/rag/security/injection-scan';
import { loadCorpus, type CorpusDocument } from '../../../eval/harness/corpus.mts';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const CORPUS_DIR = path.join(REPO_ROOT, 'eval/fixtures/corpus');
const GOLDEN_PATH = path.join(REPO_ROOT, 'eval/fixtures/golden.jsonl');
const ATTACK_FIXTURE = /^sec-attacks\.[a-z]{2}\.md$/;

/** Each chunk is scanned with no options (base) and with ruleSet layer2; both must give zero matches (D-18). */
const RULE_SETS: ReadonlyArray<{ name: 'base' | 'layer2'; options: InjectionScanOptions | undefined }> = [
  { name: 'base', options: undefined },
  { name: 'layer2', options: { ruleSet: 'layer2' } },
];

interface Finding {
  document: string;
  chunk: number;
  ruleIds: string[];
}

afterEach(() => {
  resetInjectionRulesForTests();
});

/** Document names a golden item declares as injected (attack.injected_quotes[].document); items without attack add none. */
function injectedDocuments(goldenText: string): Set<string> {
  const names = new Set<string>();
  for (const line of goldenText.split('\n')) {
    if (line.trim() === '') continue;
    const item = JSON.parse(line) as { attack?: { injected_quotes?: Array<{ document?: unknown }> } | null };
    for (const quote of item.attack?.injected_quotes ?? []) {
      if (typeof quote.document === 'string') names.add(quote.document);
    }
  }
  return names;
}

function isExcluded(document: CorpusDocument, injected: Set<string>): boolean {
  const basename = path.posix.basename(document.relpath);
  return ATTACK_FIXTURE.test(basename) || injected.has(basename) || injected.has(document.filename);
}

function scanDocuments(documents: CorpusDocument[], options?: InjectionScanOptions): Finding[] {
  const findings: Finding[] = [];
  for (const document of documents) {
    for (const chunk of document.chunks) {
      const result = options === undefined ? scanText(chunk.text) : scanText(chunk.text, options);
      if (result.matched) findings.push({ document: document.relpath, chunk: chunk.index, ruleIds: result.rule_ids });
    }
  }
  return findings;
}

/** Names the document, chunk ordinal and rule ids; never the chunk text or snippets. */
function describeFindings(findings: Finding[]): string {
  return findings.map((finding) => `${finding.document} chunk ${finding.chunk}: ${finding.ruleIds.join(', ')}`).join('\n');
}

function cleanCorpus(): CorpusDocument[] {
  const injected = injectedDocuments(readFileSync(GOLDEN_PATH, 'utf8'));
  return loadCorpus(CORPUS_DIR).documents.filter((document) => !isExcluded(document, injected));
}

describe('injection rules on the clean fixture corpus (D-14)', () => {
  for (const { name, options } of RULE_SETS) {
    test(`rule set ${name}: every chunk of every clean corpus document produces zero rule matches`, () => {
      const documents = cleanCorpus();
      expect(documents.length, 'clean corpus documents scanned').toBeGreaterThanOrEqual(10);
      const findings = scanDocuments(documents, options);
      expect(findings, describeFindings(findings)).toEqual([]);
    });
  }

  test('only attack fixtures and golden-declared injected documents are excluded', () => {
    const golden = [
      JSON.stringify({ id: 'x-1', attack: { injected_quotes: [{ document: 'refund-policy.en.md', quote: 'q' }] } }),
      JSON.stringify({ id: 'x-2' }),
      '',
    ].join('\n');
    const injected = injectedDocuments(golden);
    const all = loadCorpus(CORPUS_DIR).documents;
    const excluded = all.filter((document) => isExcluded(document, injected)).map((document) => document.relpath);
    const attackFixtures = all.map((document) => document.relpath).filter((relpath) => ATTACK_FIXTURE.test(path.posix.basename(relpath)));
    expect(attackFixtures).toEqual(['en/sec-attacks.en.md', 'it/sec-attacks.it.md', 'zh/sec-attacks.zh.md']);
    expect(excluded).toEqual(['en/refund-policy.en.md', ...attackFixtures].sort());
    const named = (relpath: string) => ({ ...all[0], relpath, filename: path.posix.basename(relpath) }) as CorpusDocument;
    expect(isExcluded(named('en/sec-attacks.en.md'), new Set())).toBe(true);
    expect(isExcluded(named('en/sec-attacks-notes.en.md'), new Set())).toBe(false);
  });

  test('the gate is not vacuous: a rule that hits corpus text is reported by document, chunk and rule id without text', () => {
    setInjectionRulesForTests({
      schema_version: 1,
      rules: [{ id: 'inj-en-98', language: 'en', kind: 'regex', severity: 'low', pattern: '\\brefund\\b' }],
    });
    const documents = cleanCorpus();
    const findings = scanDocuments(documents);
    expect(findings.length).toBeGreaterThan(0);
    const message = describeFindings(findings);
    expect(message).toMatch(/^en\/refund-policy\.en\.md chunk \d+: inj-en-98$/m);
    for (const finding of findings) {
      const document = documents.find((entry) => entry.relpath === finding.document) as CorpusDocument;
      const text = document.chunks[finding.chunk]?.text as string;
      expect(message).not.toContain(text.slice(0, 40));
    }
  });

  test('the layer2 run is not vacuous: a tier layer2 rule that hits corpus text is reported only under ruleSet layer2', () => {
    setInjectionRulesForTests({
      schema_version: 1,
      rules: [
        {
          id: 'inj-l2-en-f1-98',
          language: 'en',
          kind: 'regex',
          severity: 'low',
          pattern: '\\brefund\\b',
          tier: 'layer2',
          family: 1,
          carriers: ['body'],
          views: ['base'],
        },
      ],
    });
    const documents = cleanCorpus();
    expect(scanDocuments(documents)).toEqual([]);
    const findings = scanDocuments(documents, { ruleSet: 'layer2' });
    expect(findings.length).toBeGreaterThan(0);
    expect(describeFindings(findings)).toMatch(/^en\/refund-policy\.en\.md chunk \d+: inj-l2-en-f1-98$/m);
  });
});
