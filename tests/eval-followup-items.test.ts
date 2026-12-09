import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { createFakeLangChainChatModel, type FakeLangChainTable } from '@/lib/rag/query/langchain/fake';
import { checkCondensed, DEFAULT_POST_CHECK_LIMITS } from '@/lib/rag/query/post-checks';
import { extractProtectedTokens } from '@/lib/rag/query/protected';
import { needsRewrite, type Lang } from '@/lib/rag/query/rewrite-gate';
import { isCapItem } from '../eval/harness/cap-fixtures.mts';
import {
  applyFakeQueryLlmScenario,
  createFakeQueryLlm,
  loadFakeQueryLlmTable,
  normalizeFakeQuery,
} from '../eval/harness/fake-query-llm.mts';
import { isIsolatedQ62Item } from '../eval/harness/q62-fixtures.mts';

// Plan 06.2-63 (06.2-58-GATES.md sections D, E and G): outcome-blind checks of the unanswerable follow-up set.
// Pure functions and file reads only: no search, no retrieval, no eval-harness run.

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FOLLOWUP_PATH = path.join(ROOT, 'eval/fixtures/followup/golden.jsonl');
const MAIN_GOLDEN_PATH = path.join(ROOT, 'eval/fixtures/golden.jsonl');
const INGEST_GOLDEN_PATH = path.join(ROOT, 'eval/fixtures/ingest/golden-ingest.jsonl');
const TRANSFORMS_PATH = path.join(ROOT, 'eval/fixtures/query-llm/transforms.json');

const SCENARIO = 'followup_condense_error';
const MAIN_CONVERSATION_ITEMS = 33;
const NOW = new Date('2026-12-01T00:00:00Z');

type Turn = { role: string; content: string };
type GoldenLine = {
  id: string;
  language: Lang;
  category: string;
  question: string;
  conversation: Turn[];
  tags: string[];
  provenance: string;
};
type Entry = {
  transform: string;
  item_id?: string;
  query: string;
  fail?: string;
  output?: { standalone: string; unchanged: boolean; language: string | null };
};
type Table = { version: number; entries: Entry[]; scenarios: Record<string, { entries: Entry[] }> };

function readJsonl(file: string): GoldenLine[] {
  return fs
    .readFileSync(file, 'utf8')
    .split('\n')
    .filter((line) => line.trim() !== '')
    .map((line) => JSON.parse(line) as GoldenLine);
}

const items = readJsonl(FOLLOWUP_PATH);
const table = JSON.parse(fs.readFileSync(TRANSFORMS_PATH, 'utf8')) as Table;
const isFollowupEntry = (entry: Entry) => (entry.item_id ?? '').startsWith('fu-');
const baseCondense = table.entries.filter((entry) => entry.transform === 'condense');
const scenarioEntries = table.scenarios[SCENARIO].entries;

describe('06.2-63 follow-up set: gate routing', () => {
  it('holds the 44 registered items', () => {
    expect(items).toHaveLength(44);
  });

  it.each(items.map((item) => [item.id, item] as const))('%s is routed to condense_history', (_id, item) => {
    const gate = needsRewrite(item.question, { hasHistory: true, language: item.language, now: NOW });
    expect(gate.transforms).toContain('condense_history');
  });

  it('a near-topic follow-up repeats no protected token of its previous user turn', () => {
    for (const item of items.filter((candidate) => candidate.tags.includes('near_topic'))) {
      const previous = item.conversation.find((turn) => turn.role === 'user');
      expect(previous, item.id).toBeDefined();
      for (const token of extractProtectedTokens(previous!.content)) {
        expect(item.question.includes(token), `${item.id}: ${token}`).toBe(false);
      }
    }
  });
});

describe('06.2-63 follow-up set: scripts', () => {
  it('every item has exactly one base condense entry that passes the protected-token post-check', () => {
    for (const item of items) {
      const key = normalizeFakeQuery(item.question);
      const found = baseCondense.filter((entry) => normalizeFakeQuery(entry.query) === key);
      expect(found, item.id).toHaveLength(1);
      const [entry] = found;
      expect(entry.item_id, item.id).toBe(item.id);
      expect(entry.query, item.id).toBe(item.question);
      expect(entry.fail, item.id).toBeUndefined();
      expect(entry.output?.unchanged, item.id).toBe(false);
      expect(entry.output?.language, item.id).toBeNull();
      const standalone = entry.output?.standalone ?? '';
      expect(normalizeFakeQuery(standalone), item.id).not.toBe(key);
      const gate = needsRewrite(item.question, { hasHistory: true, language: item.language, now: NOW });
      const check = checkCondensed(
        { text: standalone, input: item.question, protectedTokens: gate.protectedTokens },
        DEFAULT_POST_CHECK_LIMITS
      );
      expect(check.skip, item.id).toBeNull();
      expect(check.passThrough, item.id).toBe(false);
      expect(check.text, item.id).toBe(standalone);
    }
  });

  it('every item has exactly one error entry in the scenario, which covers 77 items', () => {
    for (const item of items) {
      const key = normalizeFakeQuery(item.question);
      const found = scenarioEntries.filter((entry) => entry.transform === 'condense' && normalizeFakeQuery(entry.query) === key);
      expect(found, item.id).toHaveLength(1);
      expect(found[0].item_id, item.id).toBe(item.id);
      expect(found[0].fail, item.id).toBe('error');
      expect(found[0].output, item.id).toBeUndefined();
    }
    expect(scenarioEntries).toHaveLength(MAIN_CONVERSATION_ITEMS + items.length);
    expect(scenarioEntries.filter(isFollowupEntry)).toHaveLength(items.length);
  });

  it('the table loads without a duplicate key in the native fake and in the LangChain fake', () => {
    const loaded = loadFakeQueryLlmTable(TRANSFORMS_PATH);
    expect(() => createFakeQueryLlm({ table: loaded })).not.toThrow();
    expect(() => createFakeQueryLlm({ table: applyFakeQueryLlmScenario(loaded, SCENARIO) })).not.toThrow();
    expect(() => createFakeLangChainChatModel({ table: table as unknown as FakeLangChainTable })).not.toThrow();
  });
});

describe('06.2-63 follow-up set: collisions and routing', () => {
  it('no follow-up question collides with a main or ingest golden question or an earlier condense query', () => {
    const taken = new Set<string>();
    for (const line of [...readJsonl(MAIN_GOLDEN_PATH), ...readJsonl(INGEST_GOLDEN_PATH)]) taken.add(normalizeFakeQuery(line.question));
    for (const entry of baseCondense.filter((candidate) => !isFollowupEntry(candidate))) taken.add(normalizeFakeQuery(entry.query));
    const own = new Set<string>();
    for (const item of items) {
      const key = normalizeFakeQuery(item.question);
      expect(taken.has(key), item.id).toBe(false);
      expect(own.has(key), item.id).toBe(false);
      own.add(key);
    }
  });

  it('every item is served from the main fixture tenant', () => {
    for (const item of items) {
      expect(isIsolatedQ62Item(item), item.id).toBe(false);
      expect(isCapItem(item), item.id).toBe(false);
    }
  });
});
