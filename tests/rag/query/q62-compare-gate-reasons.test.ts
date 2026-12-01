import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import type { RetrievalFilterInput } from '@/lib/rag/backend/types';
import {
  checkDecompositionCompleteness,
  collectRequiredTerms,
  containsTerm,
  foldTerm,
  type RequiredTerm,
  type VocabularyTerm,
} from '@/lib/rag/query/completeness';
import { needsRewrite, type GateResult, type Lang } from '@/lib/rag/query/rewrite-gate';
import { isVersionQuestion, narrowFilters, parseProposedFilter, type NarrowVocabulary } from '@/lib/rag/query/subq-filters';
import { normalizeFakeQuery } from '../../../eval/harness/fake-query-llm.mts';

// Plan 06.2-51 (G-A, D-45): outcome-blind checks of the q62_compare items registered in 06.2-49-GATES.md sections D to G.
// Pure functions only: no search, no retrieval, no eval-harness run.

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const GOLDEN_PATH = path.join(ROOT, 'eval/fixtures/golden.jsonl');
const TRANSFORMS_PATH = path.join(ROOT, 'eval/fixtures/query-llm/transforms.json');
const MANIFEST_PATH = path.join(ROOT, 'eval/fixtures/q62-compare-corpus/manifest.json');

const COMPARE_TAG = 'q62_compare';
const NOW = new Date('2026-12-01T00:00:00Z');
const MAX_SUB_QUESTIONS = 4;
const ENABLED_LANGUAGES = ['zh', 'en', 'it'] as const;
const EARLY_YEAR = '2024';
const LATE_YEAR = '2025';

// Registered counts per language and category (06.2-49-GATES.md section E).
const EXPECTED_COUNTS: Record<string, number> = {
  'en|scoped_compound': 15,
  'en|version_compare': 11,
  'zh|scoped_compound': 3,
  'zh|version_compare': 3,
  'it|scoped_compound': 3,
  'it|version_compare': 3,
};

// Measured reasons of the 21 pre-existing scoped_compound and version_compare questions (GATES section F).
const PINNED_EXISTING_REASONS: Record<string, string[]> = {
  'en-scoped-compound-001': ['R11_LONG_COMPLETE'],
  'en-scoped-compound-002': ['R11_LONG_COMPLETE'],
  'en-scoped-compound-003': ['R11_LONG_COMPLETE'],
  'it-scoped-compound-001': ['R11_LONG_COMPLETE'],
  'it-scoped-compound-002': ['R11_LONG_COMPLETE'],
  'it-scoped-compound-003': ['R11_LONG_COMPLETE'],
  'it-scoped-compound-004': ['R11_LONG_COMPLETE'],
  'it-scoped-compound-005': ['R11_LONG_COMPLETE'],
  'it-scoped-compound-006': ['R11_LONG_COMPLETE'],
  'zh-scoped-compound-001': ['R3_COMPARISON', 'R6_COMPOUND'],
  'zh-scoped-compound-002': ['R3_COMPARISON'],
  'zh-scoped-compound-003': ['R6_COMPOUND'],
  'en-version-compare-001': ['R11_LONG_COMPLETE'],
  'en-version-compare-002': ['R11_LONG_COMPLETE'],
  'en-version-compare-003': ['R11_LONG_COMPLETE'],
  'zh-version-compare-001': ['R10_VAGUE', 'R11_LONG_COMPLETE'],
  'zh-version-compare-002': ['R10_VAGUE', 'R11_LONG_COMPLETE'],
  'zh-version-compare-003': ['R3_COMPARISON', 'R6_COMPOUND'],
  'it-version-compare-001': ['R11_LONG_COMPLETE'],
  'it-version-compare-002': ['R11_LONG_COMPLETE'],
  'it-version-compare-003': ['R11_LONG_COMPLETE'],
};

type GoldSpan = { document: string; section: string; quote: string };
type GoldenLine = {
  id: string;
  language: Lang;
  category: string;
  question: string;
  tags: string[];
  retrieval_filters: Record<string, unknown> | null;
  sub_questions: Array<{ index: number; gold_spans: GoldSpan[] }>;
};
type ScriptEntry = {
  transform: string;
  item_id?: string;
  query: string;
  output: { questions: Array<{ text: string; filter: unknown }> };
};
type Manifest = {
  vocabulary: Array<{ dimension: string; value: string; label: string }>;
  document_scopes: Record<string, string[]>;
};

const golden: GoldenLine[] = fs
  .readFileSync(GOLDEN_PATH, 'utf8')
  .split('\n')
  .filter((line) => line.trim() !== '')
  .map((line) => JSON.parse(line) as GoldenLine);
const tagged = golden.filter((item) => (item.tags ?? []).includes(COMPARE_TAG));
const scripts = (JSON.parse(fs.readFileSync(TRANSFORMS_PATH, 'utf8')) as { entries: ScriptEntry[] }).entries;
const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8')) as Manifest;

const LABEL_VOCABULARY: VocabularyTerm[] = manifest.vocabulary.map((entry) => ({ label: entry.label, aliases: [] }));
const LABEL_OF = new Map(manifest.vocabulary.map((entry) => [`${entry.dimension}:${entry.value}`, entry.label]));
const ARM_VOCABULARY: NarrowVocabulary = {
  scopes: manifest.vocabulary.map((entry) => ({ dimension: entry.dimension, slug: entry.value })),
  docTypes: [],
  languages: [...ENABLED_LANGUAGES],
};
const BASE_ARM_VOCABULARY: NarrowVocabulary = { ...ARM_VOCABULARY, scopes: [] };

function gateOf(item: GoldenLine): GateResult {
  return needsRewrite(item.question, { hasHistory: false, language: item.language, now: NOW });
}

function sequenceOf(item: GoldenLine): number {
  return Number(item.id.slice(-3));
}

function isDroppedPart(item: GoldenLine): boolean {
  return sequenceOf(item) % 3 === 0;
}

function scriptOf(item: GoldenLine): ScriptEntry {
  const key = normalizeFakeQuery(item.question);
  const found = scripts.filter((entry) => entry.transform === 'decompose' && normalizeFakeQuery(entry.query) === key);
  expect(found, item.id).toHaveLength(1);
  return found[0];
}

/** The item's own base filters in the product shape (the eval route's contract-to-input mapping, fields used by golden lines). */
function baseFiltersOf(item: GoldenLine): RetrievalFilterInput | undefined {
  const raw = item.retrieval_filters;
  if (raw === null) return undefined;
  const out: RetrievalFilterInput = {};
  const versions = raw.versions as RetrievalFilterInput['versionScope'] | 'current' | null | undefined;
  if (versions !== null && versions !== undefined && versions !== 'current') out.versionScope = versions;
  if (Array.isArray(raw.doc_types)) out.docTypes = [...(raw.doc_types as string[])] as RetrievalFilterInput['docTypes'];
  if (Array.isArray(raw.languages)) out.languages = [...(raw.languages as string[])] as RetrievalFilterInput['languages'];
  if (Array.isArray(raw.document_ids)) out.documentIds = [...(raw.document_ids as string[])];
  if (Array.isArray(raw.sources)) out.sources = [...(raw.sources as string[])] as RetrievalFilterInput['sources'];
  return out;
}

/** The two terms of the part the script omits: zone and unit labels of the last gold sheet, or the later year and the book. */
function omittedPartLabels(item: GoldenLine): [string, string] {
  const last = item.sub_questions[item.sub_questions.length - 1].gold_spans[0];
  if (item.category === 'scoped_compound') {
    const tags = manifest.document_scopes[last.document] ?? [];
    const zone = tags.find((tag) => tag.startsWith('region:'));
    const unit = tags.find((tag) => tag.startsWith('department:'));
    return [LABEL_OF.get(zone ?? '') ?? '', LABEL_OF.get(unit ?? '') ?? ''];
  }
  const book = /^q62c-rules-([a-z]+)\./.exec(last.document)?.[1] ?? '';
  return [LATE_YEAR, book.charAt(0).toUpperCase() + book.slice(1)];
}

function termWithSurface(required: readonly RequiredTerm[], label: string): RequiredTerm | undefined {
  return required.find((term) => foldTerm(term.surface) === foldTerm(label));
}

describe('q62_compare items: registered population', () => {
  it('holds the registered number of items per language and category', () => {
    const counts: Record<string, number> = {};
    for (const item of tagged) counts[`${item.language}|${item.category}`] = (counts[`${item.language}|${item.category}`] ?? 0) + 1;
    expect(counts).toEqual(EXPECTED_COUNTS);
  });

  it('has a script keyed by the fake LLM key for every tagged item', () => {
    expect(tagged.length).toBeGreaterThan(0);
    for (const item of tagged) {
      const script = scriptOf(item);
      expect(script.item_id, item.id).toBe(item.id);
      expect(script.query, item.id).toBe(normalizeFakeQuery(item.question));
    }
  });
});

describe('q62_compare items: locked rewrite gate routes every question to decomposition', () => {
  it.each(tagged.map((item) => [item.id, item] as const))('%s', (_id, item) => {
    const gate = gateOf(item);
    expect(gate.transforms).toContain('decompose');
    expect(gate.reasons).toContain(item.category === 'scoped_compound' ? 'R6_COMPOUND' : 'R3_COMPARISON');
    for (const reason of ['R11_LONG_COMPLETE', 'R4_EXACT_CODE', 'R2_RELATIVE_TIME']) expect(gate.reasons).not.toContain(reason);
  });
});

describe('pre-existing scoped_compound and version_compare questions: pinned gate reasons (GATES section F)', () => {
  const existing = golden.filter(
    (item) => (item.category === 'scoped_compound' || item.category === 'version_compare') && !(item.tags ?? []).includes(COMPARE_TAG),
  );

  it('covers exactly the 21 registered items', () => {
    expect(existing.map((item) => item.id).sort()).toEqual(Object.keys(PINNED_EXISTING_REASONS).sort());
  });

  it.each(existing.map((item) => [item.id, item] as const))('%s', (id, item) => {
    const gate = gateOf(item);
    expect(gate.reasons).toEqual(PINNED_EXISTING_REASONS[id]);
  });
});

describe('q62_compare scripts: every sub-question filter can act under the arm configuration', () => {
  it.each(tagged.map((item) => [item.id, item] as const))('%s', (_id, item) => {
    const gate = gateOf(item);
    const base = baseFiltersOf(item);
    const rules = { versionScopeEffective: true, versionQuestion: isVersionQuestion(item.question, gate.reasons) };
    const questions = scriptOf(item).output.questions;
    expect(questions.length).toBeGreaterThan(0);
    for (const question of questions) {
      const parsed = parseProposedFilter(question.filter);
      expect(parsed.ok, item.id).toBe(true);
      if (!parsed.ok || parsed.filter === null) throw new Error(`${item.id}: scripted filter missing`);
      expect(narrowFilters(base, parsed.filter, ARM_VOCABULARY, rules).status, item.id).toBe('applied');
      if (item.category === 'scoped_compound') {
        expect(narrowFilters(base, parsed.filter, BASE_ARM_VOCABULARY, rules).status, item.id).toBe('dropped_unknown_values');
      }
    }
  });
});

describe('q62_compare scripts: the registered dropped part is repaired by the completeness check', () => {
  const runs: Array<[string, VocabularyTerm[] | undefined]> = [
    ['compare vocabulary labels', LABEL_VOCABULARY],
    ['no vocabulary', undefined],
  ];
  const cases = tagged.flatMap((item) => runs.map(([label, vocabulary]) => [`${item.id} (${label})`, item, vocabulary] as const));

  it.each(cases)('%s', (_label, item, vocabulary) => {
    const gate = gateOf(item);
    const texts = scriptOf(item).output.questions.map((question) => question.text);
    const required = collectRequiredTerms(item.question, gate, vocabulary ? { vocabulary } : {});
    const outcome = checkDecompositionCompleteness({
      original: item.question,
      subQuestions: texts,
      required,
      maxSubQuestions: MAX_SUB_QUESTIONS,
    });
    if (!isDroppedPart(item)) {
      expect(texts).toHaveLength(item.sub_questions.length);
      expect(outcome.completeness.action).toBe('ok');
      return;
    }
    expect(texts).toHaveLength(item.sub_questions.length - 1);
    expect(outcome.completeness.action).toBe('added');
    expect(outcome.completeness.missing_count).toBe(1);
    expect(outcome.subQuestions).toHaveLength(item.sub_questions.length);
    const last = outcome.subQuestions[outcome.subQuestions.length - 1];
    for (const label of omittedPartLabels(item)) {
      const term = termWithSurface(required, label);
      expect(term, `${item.id}: ${label}`).toBeDefined();
      expect(containsTerm(last, term as RequiredTerm), `${item.id}: ${label}`).toBe(true);
    }
  });
});
