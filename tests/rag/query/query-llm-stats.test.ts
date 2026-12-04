import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, test, vi, type MockInstance } from 'vitest';
import registry from '../../../config/rag/language-packs.json';
import {
  parseLimits,
  parseQueryLlmCalls,
  percentileNearestRank,
  QueryLlmStatsSchema,
  runQueryLlmStats,
  summarizeDecompose,
  summarizeQueryLlmCalls,
  traceEnabledLanguages,
  traceRewriteLanguage,
  type QueryLlmCallRecord,
  type StatsGoldenItem,
  type StatsTrace,
} from '../../../eval/harness/query-llm-stats.mts';
import { isOtherLanguage, rewriteReferenceLanguage } from '../../../src/lib/rag/query/rewrite-language.ts';

const MARKER = 'MARKER-7f3a';
const MODEL = 'openai/gpt-4.1-nano';
const OTHER_MODEL = 'vendor/small-model-1';
const TOKEN = /^[A-Za-z0-9_.:/-]{1,128}$/;

type Pack = { code: string; script: string; stopwords: { detection: string[] } };
const packs = (registry as { packs: Pack[] }).packs;
const HAN = packs.find((pack) => pack.script === 'Hani')!.code;
const latinPack = packs.find((pack) => pack.script === 'Latn' && pack.stopwords.detection.length > 0)!;
const LATIN = latinPack.code;
const otherStopwords = new Set(packs.filter((pack) => pack.code !== LATIN).flatMap((pack) => pack.stopwords.detection));
const latinOnly = latinPack.stopwords.detection.filter((word) => !otherStopwords.has(word));
/** A neutral sentence the registry detector reads confidently as the Latin-script pack: three of its own stopwords. */
const LATIN_TEXT = `${latinOnly[0]} widget ${latinOnly[1]} gadget ${latinOnly[2]} sprocket`;
/** A neutral Han-script sentence (all Han letters, detector confidence 1). */
const HAN_TEXT = '合同期限多少天';
const NO_EVIDENCE = '12345 678 ?';

let spies: MockInstance[] = [];
let tmp = '';

beforeEach(() => {
  spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((method) => vi.spyOn(console, method).mockImplementation(() => undefined));
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'query-llm-stats-'));
});

afterEach(() => {
  for (const spy of spies) spy.mockRestore();
  fs.rmSync(tmp, { recursive: true, force: true });
});

function consoleText(): string {
  return spies.flatMap((spy) => spy.mock.calls.map((call) => call.map((value) => String(value)).join(' '))).join('\n');
}

function rec(
  seq: number,
  transform: string,
  wallMs: number,
  outcome: QueryLlmCallRecord['outcome'],
  extra: Partial<QueryLlmCallRecord> & Record<string, unknown> = {},
): QueryLlmCallRecord {
  return {
    seq,
    transform,
    model: MODEL,
    wall_ms: wallMs,
    input_tokens: outcome === 'ok' ? 100 : null,
    output_tokens: outcome === 'ok' ? 20 : null,
    outcome,
    error_kind: outcome === 'ok' ? null : outcome,
    target_language: null,
    ...extra,
  } as QueryLlmCallRecord;
}

function writeLines(name: string, rows: unknown[]): string {
  const file = path.join(tmp, name);
  fs.writeFileSync(file, rows.map((row) => (typeof row === 'string' ? row : JSON.stringify(row))).join('\n') + '\n');
  return file;
}

type TraceOptions = {
  language?: string;
  decompose?: string;
  expand?: string;
  subQuestions?: string[];
  expanded?: string[];
  skipped?: Array<{ transform: string; reason: string }>;
  counts?: Record<string, Record<string, number>>;
  text?: string;
  original?: string;
  standalone?: string;
  gateLang?: string;
  protectedTokens?: string[];
};

function trace(itemId: string, options: TraceOptions = {}): StatsTrace {
  const text = options.text ?? 'synthetic question';
  const subQuestions = options.subQuestions ?? [];
  return {
    item_id: itemId,
    query: text,
    context: text,
    answer: text,
    query_plan: {
      original: options.original ?? text,
      standalone: options.standalone ?? options.original ?? text,
      language: options.language ?? LATIN,
      gate: { lang: options.gateLang ?? options.language ?? LATIN, protected_tokens: options.protectedTokens ?? [] },
      variants: [
        { kind: 'original', text, language: options.language ?? LATIN },
        ...subQuestions.map((question, index) => ({ kind: 'sub_question', text: question, sub_question_index: index })),
        ...(options.expanded ?? []).map((variant) => ({ kind: 'expanded', text: variant })),
      ],
      sub_questions: subQuestions,
      skipped: options.skipped ?? [],
    },
    stage_status: { decompose: options.decompose ?? 'ok', expand: options.expand ?? 'skipped' },
    stage_counts: options.counts ?? {},
  } as StatsTrace;
}

function golden(id: string, category: string, language: string = LATIN): StatsGoldenItem {
  return { id, category, language, question: 'synthetic question' } as StatsGoldenItem;
}

const DECOMPOSE_OPTIONS = { compound: ['cat_a'], excluded: ['cat_c'], maxSubQuestions: 4, confidenceThreshold: 0.6 };

describe('percentileNearestRank', () => {
  test('nearest rank: p50 is 1000 and p95 is 1900 on 100..2000; one value gives itself; no value gives null', () => {
    const values = Array.from({ length: 20 }, (_unused, index) => (index + 1) * 100).reverse();
    expect(percentileNearestRank(values, 50)).toBe(1000);
    expect(percentileNearestRank(values, 95)).toBe(1900);
    expect(percentileNearestRank([750], 50)).toBe(750);
    expect(percentileNearestRank([750], 95)).toBe(750);
    expect(percentileNearestRank([], 50)).toBeNull();
    expect(percentileNearestRank([], 95)).toBeNull();

    const onlyFailed = summarizeQueryLlmCalls([rec(1, 'condense', 900, 'timeout'), rec(2, 'condense', 0, 'capped')], { limits: [], dropFirst: 0 });
    const stats = onlyFailed.by_model[MODEL]!.by_transform.condense!;
    expect(stats.p50_ms).toBeNull();
    expect(stats.p95_ms).toBeNull();
    expect(stats.max_ms).toBeNull();
    expect(stats.mean_ms).toBeNull();
  });
});

describe('summarizeQueryLlmCalls', () => {
  test('share within a limit: 4 of 10 sent calls at or below 600 ms; 600 counts, 601 does not; capped calls are excluded', () => {
    const records = [
      rec(1, 'condense', 100, 'ok'),
      rec(2, 'condense', 300, 'ok'),
      rec(3, 'condense', 500, 'ok'),
      rec(4, 'condense', 600, 'ok'),
      rec(5, 'condense', 601, 'ok'),
      rec(6, 'condense', 900, 'ok'),
      rec(7, 'condense', 1200, 'ok'),
      rec(8, 'condense', 590, 'timeout'),
      rec(9, 'condense', 580, 'timeout'),
      rec(10, 'condense', 20, 'error'),
      rec(11, 'condense', 0, 'capped'),
      rec(12, 'condense', 0, 'capped'),
    ];
    const limits = parseLimits('condense=600,2000');
    expect(limits).toEqual([
      { transform: 'condense', ms: 600 },
      { transform: null, ms: 2000 },
    ]);
    const stats = summarizeQueryLlmCalls(records, { limits, dropFirst: 0 }).by_model[MODEL]!.by_transform.condense!;
    expect(stats.n).toBe(10);
    expect([stats.ok, stats.timeout, stats.error, stats.capped]).toEqual([7, 2, 1, 2]);
    expect(stats.share_within['600']).toBe(0.4);
    expect(stats.share_within['2000']).toBe(0.7);
    expect(stats.p50_ms).toBe(600);
    expect(stats.p95_ms).toBe(1200);
    expect(stats.max_ms).toBe(1200);
    expect(stats.mean_ms).toBeCloseTo(4201 / 7, 6);
    expect(stats.input_tokens).toBe(700);
    expect(stats.output_tokens).toBe(140);

    const other = summarizeQueryLlmCalls([rec(1, 'translate', 100, 'ok')], { limits, dropFirst: 0 }).by_model[MODEL]!.by_transform.translate!;
    expect(other.share_within).toEqual({ '2000': 1 });

    expect(() => parseLimits('condense=fast')).toThrow();
    expect(() => parseLimits('condense=-5')).toThrow();
    expect(parseLimits('condense=600,translate=600,expand=700,decompose=800')).toHaveLength(4);
  });

  test('drop-first 3 removes the three lowest seq values of each transform before every statistic', () => {
    const records = [
      rec(9, 'condense', 200, 'ok'),
      rec(1, 'condense', 9000, 'ok'),
      rec(8, 'translate', 300, 'ok'),
      rec(3, 'condense', 9000, 'timeout'),
      rec(2, 'translate', 9000, 'ok'),
      rec(5, 'condense', 9000, 'ok'),
      rec(4, 'translate', 9000, 'error'),
      rec(7, 'condense', 100, 'ok'),
      rec(6, 'translate', 9000, 'ok'),
    ];
    const summary = summarizeQueryLlmCalls(records, { limits: [{ transform: null, ms: 600 }], dropFirst: 3 });
    expect(summary.drop_first).toBe(3);
    const condense = summary.by_model[MODEL]!.by_transform.condense!;
    expect(condense.n).toBe(2);
    expect([condense.ok, condense.timeout]).toEqual([2, 0]);
    expect(condense.max_ms).toBe(200);
    expect(condense.share_within['600']).toBe(1);
    const translate = summary.by_model[MODEL]!.by_transform.translate!;
    expect(translate.n).toBe(1);
    expect(translate.error).toBe(0);
    expect(translate.p50_ms).toBe(300);
    expect(translate.input_tokens).toBe(100);
  });

  test('two models in one calls file give one block each and no statistic mixes them', () => {
    const records = [
      rec(1, 'condense', 100, 'ok'),
      rec(2, 'condense', 1000, 'ok', { model: OTHER_MODEL }),
      rec(3, 'condense', 200, 'ok'),
      rec(4, 'condense', 0, 'capped', { model: OTHER_MODEL }),
    ];
    const summary = summarizeQueryLlmCalls(records, { limits: [{ transform: 'condense', ms: 600 }], dropFirst: 0 });
    expect(Object.keys(summary.by_model).sort()).toEqual([MODEL, OTHER_MODEL].sort());
    const first = summary.by_model[MODEL]!.by_transform.condense!;
    const second = summary.by_model[OTHER_MODEL]!.by_transform.condense!;
    expect([first.n, first.max_ms, first.share_within['600'], first.capped]).toEqual([2, 200, 1, 0]);
    expect([second.n, second.p50_ms, second.share_within['600'], second.capped]).toEqual([1, 1000, 0, 1]);
  });
});

describe('the CLI', () => {
  test('an invalid record stops the tool with exit 2 and names the line number, never the line content', () => {
    const valid = rec(1, 'condense', 100, 'ok');
    const missingSeq: Record<string, unknown> = { ...rec(2, 'condense', 100, 'ok', { error_kind: MARKER }) };
    delete missingSeq.seq;
    const out = path.join(tmp, 'stats.json');
    const missing = writeLines('missing.jsonl', [valid, missingSeq]);
    expect(runQueryLlmStats(['--calls', missing, '--out', out])).toBe(2);
    expect(consoleText()).toMatch(/line 2\b/);
    expect(consoleText()).not.toContain(MARKER);
    expect(fs.existsSync(out)).toBe(false);

    const unknown = writeLines('unknown.jsonl', [valid, valid, { ...rec(3, 'condense', 100, 'ok'), outcome: 'partial-MARKER' }]);
    expect(runQueryLlmStats(['--calls', unknown, '--out', out])).toBe(2);
    expect(consoleText()).toMatch(/line 3\b/);
    expect(consoleText()).not.toContain('partial-MARKER');
    expect(fs.existsSync(out)).toBe(false);

    expect(() => parseQueryLlmCalls(`${JSON.stringify(valid)}\nnot json ${MARKER}\n`)).toThrow(/line 2\b/);
    expect(() => parseQueryLlmCalls(`${JSON.stringify(valid)}\nnot json ${MARKER}\n`)).not.toThrow(new RegExp(MARKER));
  });

  test('region: one value for every record is kept; absent gives null; mixed gives null and exit 2', () => {
    const out = path.join(tmp, 'stats.json');
    const same = writeLines('same.jsonl', [rec(1, 'condense', 100, 'ok', { region: 'dub1' }), rec(2, 'condense', 200, 'ok', { region: 'dub1' })]);
    expect(runQueryLlmStats(['--calls', same, '--out', out])).toBe(0);
    expect(JSON.parse(fs.readFileSync(out, 'utf8')).region).toBe('dub1');

    const absent = writeLines('absent.jsonl', [rec(1, 'condense', 100, 'ok'), rec(2, 'condense', 200, 'ok')]);
    expect(runQueryLlmStats(['--calls', absent, '--out', out])).toBe(0);
    expect(JSON.parse(fs.readFileSync(out, 'utf8')).region).toBeNull();

    fs.rmSync(out);
    const mixed = writeLines('mixed.jsonl', [rec(1, 'condense', 100, 'ok', { region: 'dub1' }), rec(2, 'condense', 200, 'ok', { region: 'fra1' })]);
    expect(runQueryLlmStats(['--calls', mixed, '--out', out])).toBe(2);
    expect(fs.existsSync(out)).toBe(false);
    const partial = writeLines('partial.jsonl', [rec(1, 'condense', 100, 'ok', { region: 'dub1' }), rec(2, 'condense', 200, 'ok')]);
    expect(runQueryLlmStats(['--calls', partial, '--out', out])).toBe(2);
    expect(fs.existsSync(out)).toBe(false);
  });
});

describe('summarizeDecompose', () => {
  test('decompose groups: split, at-cap and mean fan-out over decompose-ok items only', () => {
    const items = [golden('i1', 'cat_b'), golden('i2', 'cat_b'), golden('i3', 'cat_b'), golden('i4', 'cat_b'), golden('i5', 'cat_b'), golden('i6', 'cat_b')];
    const traces = [
      trace('i1', { subQuestions: [] }),
      trace('i2', { subQuestions: [] }),
      trace('i3', { subQuestions: ['first part', 'second part'] }),
      trace('i4', { subQuestions: ['part one', 'part two', 'part three', 'part four'] }),
      trace('i5', { decompose: 'skipped', subQuestions: ['ignored a', 'ignored b'] }),
      trace('i6', { decompose: 'disabled' }),
    ];
    const result = summarizeDecompose(traces, items, DECOMPOSE_OPTIONS);
    expect(result.decompose.groups.non_compound).toEqual({ n: 4, split_share: 0.5, at_cap_share: 0.25, mean_fanout: 1.5 });
    expect(result.decompose.groups.compound).toEqual({ n: 0, split_share: null, at_cap_share: null, mean_fanout: null });
    expect(result.decompose.groups.excluded.n).toBe(0);

    const grouped = summarizeDecompose(
      [trace('a1', { subQuestions: ['x one', 'x two'] }), trace('c1', { subQuestions: [] })],
      [golden('a1', 'cat_a'), golden('c1', 'cat_c')],
      DECOMPOSE_OPTIONS,
    );
    expect(grouped.decompose.groups.compound).toEqual({ n: 1, split_share: 1, at_cap_share: 0, mean_fanout: 2 });
    expect(grouped.decompose.groups.excluded).toEqual({ n: 1, split_share: 0, at_cap_share: 0, mean_fanout: 0 });
    expect(grouped.decompose.groups.non_compound.n).toBe(0);
  });

  test('language block: language_dropped_share per golden item language; a missing count key reads as 0', () => {
    const items = ['l1', 'l2', 'l3', 'l4', 'l5'].map((id) => golden(id, 'cat_b', LATIN));
    const traces = items.map((item, index) =>
      trace(item.id, index === 0 ? { counts: { decompose: { language_dropped: 2 } } } : index === 1 ? { counts: { decompose: { duplicate_dropped: 1 } } } : {}),
    );
    const result = summarizeDecompose(traces, items, DECOMPOSE_OPTIONS);
    expect(result.language[LATIN]).toEqual({ n: 5, language_dropped_share: 0.2, reference_other_n: 0, same_reference_dropped_share: 0.2 });
    expect(result.language[HAN]).toBeUndefined();
  });

  test('protected_token_lost_items counts items, not skip entries', () => {
    const items = [golden('p1', 'cat_b'), golden('p2', 'cat_b'), golden('p3', 'cat_b')];
    const traces = [
      trace('p1', {
        skipped: [
          { transform: 'decompose', reason: 'protected_token_lost' },
          { transform: 'expand', reason: 'protected_token_lost' },
        ],
      }),
      trace('p2', { skipped: [{ transform: 'expand', reason: 'protected_token_lost' }] }),
      trace('p3', {
        skipped: [
          { transform: 'decompose', reason: 'timeout' },
          { transform: 'translate', reason: 'protected_token_lost' },
        ],
      }),
    ];
    expect(summarizeDecompose(traces, items, DECOMPOSE_OPTIONS).decompose.protected_token_lost_items).toBe(2);
  });

  test('kept_language_mismatch: a confident other-language sub-question counts 1, no detection evidence counts 0', () => {
    const items = [golden('k1', 'cat_b'), golden('k2', 'cat_b')];
    const traces = [
      trace('k1', { language: LATIN, subQuestions: [HAN_TEXT, NO_EVIDENCE, LATIN_TEXT], expand: 'ok', expanded: [HAN_TEXT, LATIN_TEXT] }),
      trace('k2', { language: LATIN, expand: 'ok', expanded: [NO_EVIDENCE], counts: { expand: { language_dropped: 1 } } }),
    ];
    const result = summarizeDecompose(traces, items, DECOMPOSE_OPTIONS);
    expect(result.decompose.kept_language_mismatch).toBe(1);
    expect(result.expand).toEqual({ items_ok: 2, kept_language_mismatch: 1, language_dropped_items: 1 });
  });
});

describe('summarizeDecompose on the guard\'s reference language (06-57, WR-01)', () => {
  /** A neutral Han-script request with no other-script stopword: its reference is the Han-script language whatever gate.lang says. */
  const HAN_ORIGINAL = '组件甲和组件乙的合同期限';
  const HAN_PART = '组件乙的合同期限多少天';

  test('kept Han-script sub-questions of a Han-script request count 0 under another gate language; a confident Latin-script one counts 1', () => {
    const items = [golden('r1', 'cat_b', HAN), golden('r2', 'cat_b', HAN)];
    const traces = [
      trace('r1', { original: HAN_ORIGINAL, gateLang: LATIN, language: LATIN, subQuestions: [HAN_TEXT, HAN_PART] }),
      trace('r2', { original: HAN_ORIGINAL, gateLang: LATIN, language: LATIN, subQuestions: [HAN_TEXT, LATIN_TEXT] }),
    ];
    expect(summarizeDecompose(traces, items, DECOMPOSE_OPTIONS).decompose.kept_language_mismatch).toBe(1);
  });

  test('a kept sub-question equal to the standalone query after normalization counts 0 although the detector reads another language', () => {
    const items = [golden('s1', 'cat_b', HAN)];
    const standalone = LATIN_TEXT;
    const traces = [
      trace('s1', { original: HAN_ORIGINAL, standalone, gateLang: HAN, language: HAN, subQuestions: [`  ${standalone.toUpperCase()}  `, `${standalone} extra`] }),
    ];
    expect(isOtherLanguage(standalone, HAN, 0.6)).toBe(true);
    expect(summarizeDecompose(traces, items, DECOMPOSE_OPTIONS).decompose.kept_language_mismatch).toBe(1);
  });

  test('expand.kept_language_mismatch follows the same rule for expanded variants', () => {
    const items = [golden('e1', 'cat_b', HAN)];
    const traces = [trace('e1', { original: HAN_ORIGINAL, gateLang: LATIN, language: LATIN, expand: 'ok', expanded: [HAN_TEXT, HAN_PART, LATIN_TEXT] })];
    expect(summarizeDecompose(traces, items, DECOMPOSE_OPTIONS).expand).toEqual({ items_ok: 1, kept_language_mismatch: 1, language_dropped_items: 0 });
  });

  test('reference_other_n and same_reference_dropped_share per golden language; n and language_dropped_share as before', () => {
    const items = ['h1', 'h2', 'h3', 'h4'].map((id) => golden(id, 'cat_b', HAN));
    const traces = [
      trace('h1', { original: HAN_ORIGINAL, gateLang: LATIN, counts: { decompose: { language_dropped: 1 } } }),
      trace('h2', { original: 'synthetic widget', gateLang: LATIN, counts: { decompose: { language_dropped: 2 } } }),
      trace('h3', { original: HAN_ORIGINAL, gateLang: HAN }),
      trace('h4', { original: 'synthetic gadget', gateLang: LATIN, decompose: 'skipped' }),
    ];
    const result = summarizeDecompose(traces, items, DECOMPOSE_OPTIONS);
    expect(result.language[HAN]).toEqual({ n: 3, language_dropped_share: 0.666667, reference_other_n: 1, same_reference_dropped_share: 0.5 });

    const allOther = summarizeDecompose([trace('o1', { original: 'synthetic widget', gateLang: LATIN })], [golden('o1', 'cat_b', HAN)], DECOMPOSE_OPTIONS);
    expect(allOther.language[HAN]).toEqual({ n: 1, language_dropped_share: 0, reference_other_n: 1, same_reference_dropped_share: null });
  });

  test('for every trace of a table of cases, the verdict on a kept variant equals isOtherLanguage called the way the guard calls it', () => {
    const cases: Array<{ original: string; tokens: string[]; gateLang: string; standalone: string; text: string }> = [
      { original: HAN_ORIGINAL, tokens: [], gateLang: LATIN, standalone: HAN_ORIGINAL, text: HAN_PART },
      { original: HAN_ORIGINAL, tokens: [], gateLang: LATIN, standalone: HAN_ORIGINAL, text: LATIN_TEXT },
      { original: `${HAN_ORIGINAL} ${latinOnly[0]}`, tokens: [], gateLang: LATIN, standalone: HAN_ORIGINAL, text: HAN_PART },
      { original: `QX-1 ${latinOnly[0]} ${HAN_ORIGINAL}`, tokens: [`QX-1 ${latinOnly[0]}`], gateLang: LATIN, standalone: HAN_ORIGINAL, text: HAN_PART },
      { original: `QX-1 ${latinOnly[0]} ${HAN_ORIGINAL}`, tokens: [`QX-1 ${latinOnly[0]}`], gateLang: LATIN, standalone: `QX-1 ${latinOnly[0]} ${HAN_ORIGINAL}`, text: HAN_PART },
      { original: `QX-1 ${latinOnly[0]} ${HAN_ORIGINAL}`, tokens: [`QX-1 ${latinOnly[0]}`], gateLang: LATIN, standalone: `QX-1 ${latinOnly[0]} ${HAN_ORIGINAL}`, text: LATIN_TEXT },
      { original: 'synthetic widget', tokens: [], gateLang: HAN, standalone: 'synthetic widget', text: LATIN_TEXT },
      { original: 'synthetic widget', tokens: [], gateLang: LATIN, standalone: LATIN_TEXT, text: LATIN_TEXT },
      { original: 'synthetic widget', tokens: [], gateLang: HAN, standalone: LATIN_TEXT, text: ` ${LATIN_TEXT} ` },
      { original: 'synthetic widget', tokens: [], gateLang: LATIN, standalone: 'synthetic widget', text: NO_EVIDENCE },
      { original: HAN_ORIGINAL, tokens: [], gateLang: HAN, standalone: HAN_ORIGINAL, text: 'il modulo the module' },
    ];
    for (const [index, entry] of cases.entries()) {
      const id = `t${index}`;
      // runQueryLayer's rewriteLanguage: gate.lang on a condensed turn (WR-02), else the shared reference of the request text.
      const reference = entry.standalone !== entry.original ? entry.gateLang : rewriteReferenceLanguage(entry.original, entry.tokens, entry.gateLang);
      const guard = isOtherLanguage(entry.text, reference, DECOMPOSE_OPTIONS.confidenceThreshold, entry.standalone) ? 1 : 0;
      const base = { original: entry.original, standalone: entry.standalone, gateLang: entry.gateLang, protectedTokens: entry.tokens };
      const sub = summarizeDecompose([trace(id, { ...base, subQuestions: [entry.text] })], [golden(id, 'cat_b')], DECOMPOSE_OPTIONS);
      const exp = summarizeDecompose([trace(id, { ...base, expand: 'ok', expanded: [entry.text] })], [golden(id, 'cat_b')], DECOMPOSE_OPTIONS);
      expect(sub.decompose.kept_language_mismatch, `case ${index} sub_question`).toBe(guard);
      expect(exp.expand.kept_language_mismatch, `case ${index} expanded`).toBe(guard);
    }
  });

  test('a plan without original, standalone, gate.lang or gate.protected_tokens is refused with exit 2, naming the line and key only', () => {
    const removals: Array<(plan: Record<string, unknown>) => void> = [
      (plan) => delete plan.original,
      (plan) => delete plan.standalone,
      (plan) => delete (plan.gate as Record<string, unknown>).lang,
      (plan) => delete (plan.gate as Record<string, unknown>).protected_tokens,
    ];
    const calls = writeLines('calls.jsonl', [rec(1, 'decompose', 900, 'ok')]);
    const goldenFile = writeLines('golden.jsonl', [golden('m1', 'cat_a')]);
    for (const remove of removals) {
      const row = JSON.parse(JSON.stringify(trace('m1', { original: `${MARKER} synthetic`, protectedTokens: [MARKER] }))) as { query_plan: Record<string, unknown> };
      remove(row.query_plan);
      const traces = writeLines('traces.jsonl', [JSON.stringify(trace('m0')), row]);
      const out = path.join(tmp, 'refused', 'stats.json');
      const code = runQueryLlmStats(['--calls', calls, '--out', out, '--traces', traces, '--golden', goldenFile, '--compound-categories', 'cat_a']);
      expect(code).toBe(2);
      expect(fs.existsSync(out)).toBe(false);
      expect(consoleText()).toContain('traces line 2: missing or invalid key query_plan');
      expect(consoleText()).not.toContain(MARKER);
    }
  });
});

describe('Amendment 3: the stats reference is the layer\'s rewrite language (WR-01 enabled languages, WR-02 condensed turns)', () => {
  const HAN_ORIGINAL = '组件甲和组件乙的合同期限';
  const HAN_PART = '组件乙的合同期限多少天';
  const ALL_CODES = packs.map((pack) => pack.code);
  const WITHOUT_HAN = ALL_CODES.filter((code) => code !== HAN);
  const LATIN_PART = `${LATIN_TEXT} extra`;

  function withLanguages(base: StatsTrace, supported: string | null, primary: string | null, detection = true): StatsTrace {
    const env: Record<string, string> = {};
    if (supported !== null) env.RAG_SUPPORTED_LANGUAGES = supported;
    if (primary !== null) env.RAG_PRIMARY_LANGUAGE = primary;
    const plan = base.query_plan!;
    return {
      ...base,
      effective_config: { rag_env: env },
      query_plan: { ...plan, ...(detection ? { language_detection: { language: plan.gate.lang, confidence: 1, source: 'primary' } } : {}) },
    };
  }

  /** A Han-script request under a Latin-script gate language with one Latin-script sub-question and one Han-script expansion. */
  function hanRequest(id: string, standalone?: string): StatsTrace {
    return trace(id, {
      original: HAN_ORIGINAL,
      ...(standalone ? { standalone } : {}),
      gateLang: LATIN,
      language: LATIN,
      subQuestions: [LATIN_PART],
      expand: 'ok',
      expanded: [HAN_PART],
    });
  }

  test('enabled-language exclusion: without the Han-script language enabled the reference is gate.lang; with it, the script reference', () => {
    const items = [golden('x1', 'cat_b', HAN)];
    const excluded = withLanguages(hanRequest('x1'), WITHOUT_HAN.join(','), LATIN);
    expect(traceEnabledLanguages(excluded)).toEqual(WITHOUT_HAN);
    expect(traceRewriteLanguage(excluded)).toBe(LATIN);
    expect(traceRewriteLanguage(excluded)).toBe(rewriteReferenceLanguage(HAN_ORIGINAL, [], LATIN, WITHOUT_HAN));
    const off = summarizeDecompose([excluded], items, DECOMPOSE_OPTIONS);
    expect(off.decompose.kept_language_mismatch).toBe(0);
    expect(off.expand.kept_language_mismatch).toBe(1);
    expect(off.language[HAN]?.reference_other_n).toBe(1);
    expect(off.reference).toEqual({ enabled_languages: [...WITHOUT_HAN].sort(), enabled_items: 1, unconfigured_items: 0, condensed_items: 0 });

    const monolingual = withLanguages(hanRequest('x1'), LATIN, LATIN);
    expect(traceRewriteLanguage(monolingual)).toBe(LATIN);
    expect(summarizeDecompose([monolingual], items, DECOMPOSE_OPTIONS).decompose.kept_language_mismatch).toBe(0);

    const enabled = withLanguages(hanRequest('x1'), ALL_CODES.join(','), LATIN);
    expect(traceRewriteLanguage(enabled)).toBe(HAN);
    const on = summarizeDecompose([enabled], items, DECOMPOSE_OPTIONS);
    expect(on.decompose.kept_language_mismatch).toBe(1);
    expect(on.expand.kept_language_mismatch).toBe(0);
    expect(on.language[HAN]?.reference_other_n).toBe(0);
    expect(on.reference.enabled_languages).toEqual([...ALL_CODES].sort());
  });

  test('languages unconfigured for the layer exclude nothing, as in the layer: no config, blank, invalid, no primary, no resolved detection', () => {
    const items = [golden('u1', 'cat_b', HAN)];
    const cases: StatsTrace[] = [
      hanRequest('u1'),
      withLanguages(hanRequest('u1'), '', ''),
      withLanguages(hanRequest('u1'), `${LATIN},qq`, LATIN),
      withLanguages(hanRequest('u1'), WITHOUT_HAN.join(','), null),
      withLanguages(hanRequest('u1'), WITHOUT_HAN.join(','), HAN),
      withLanguages(hanRequest('u1'), WITHOUT_HAN.join(','), LATIN, false),
    ];
    for (const [index, entry] of cases.entries()) {
      expect(traceEnabledLanguages(entry), `case ${index}`).toBeUndefined();
      expect(traceRewriteLanguage(entry), `case ${index}`).toBe(HAN);
      const result = summarizeDecompose([entry], items, DECOMPOSE_OPTIONS);
      expect(result.decompose.kept_language_mismatch, `case ${index}`).toBe(1);
      expect(result.reference, `case ${index}`).toEqual({ enabled_languages: null, enabled_items: 0, unconfigured_items: 1, condensed_items: 0 });
    }
  });

  test('a condensed trace (standalone differs from original) takes gate.lang; the same trace passing through keeps the script reference', () => {
    const items = [golden('c1', 'cat_b', HAN)];
    const condensed = withLanguages(hanRequest('c1', `${LATIN_TEXT} standalone`), ALL_CODES.join(','), LATIN);
    expect(rewriteReferenceLanguage(HAN_ORIGINAL, [], LATIN, ALL_CODES)).toBe(HAN);
    expect(traceRewriteLanguage(condensed)).toBe(LATIN);
    const result = summarizeDecompose([condensed], items, DECOMPOSE_OPTIONS);
    expect(result.decompose.kept_language_mismatch).toBe(0);
    expect(result.expand.kept_language_mismatch).toBe(1);
    expect(result.language[HAN]?.reference_other_n).toBe(1);
    expect(result.reference.condensed_items).toBe(1);

    const unconfiguredCondensed = hanRequest('c1', `${LATIN_TEXT} standalone`);
    expect(traceRewriteLanguage(unconfiguredCondensed)).toBe(LATIN);

    const passThrough = withLanguages(hanRequest('c1'), ALL_CODES.join(','), LATIN);
    expect(traceRewriteLanguage(passThrough)).toBe(HAN);
    expect(summarizeDecompose([passThrough], items, DECOMPOSE_OPTIONS).reference.condensed_items).toBe(0);
  });

  test('the reference block is written and printed with codes and counts only; matched traces with different enabled languages exit 2', () => {
    const calls = writeLines('calls.jsonl', [rec(1, 'decompose', 900, 'ok')]);
    const goldenFile = writeLines('golden.jsonl', [golden('g1', 'cat_a', HAN), golden('g2', 'cat_a', HAN)]);
    const out = path.join(tmp, 'reference', 'stats.json');
    const args = (traces: string) => ['--calls', calls, '--out', out, '--traces', traces, '--golden', goldenFile, '--compound-categories', 'cat_a'];

    const same = writeLines('same.jsonl', [
      withLanguages(hanRequest('g1'), WITHOUT_HAN.join(','), LATIN),
      withLanguages(hanRequest('g2', LATIN_TEXT), WITHOUT_HAN.join(','), LATIN),
    ]);
    expect(runQueryLlmStats(args(same))).toBe(0);
    const written = QueryLlmStatsSchema.parse(JSON.parse(fs.readFileSync(out, 'utf8')));
    expect(written.reference).toEqual({ enabled_languages: [...WITHOUT_HAN].sort(), enabled_items: 2, unconfigured_items: 0, condensed_items: 1 });
    expect(consoleText()).toContain(`reference enabled_languages ${[...WITHOUT_HAN].sort().join(',')}, enabled_items 2, unconfigured_items 0, condensed_items 1`);

    fs.rmSync(out);
    const mixed = writeLines('mixed.jsonl', [
      withLanguages(hanRequest('g1'), WITHOUT_HAN.join(','), LATIN),
      withLanguages(hanRequest('g2'), ALL_CODES.join(','), LATIN),
    ]);
    expect(runQueryLlmStats(args(mixed))).toBe(2);
    expect(fs.existsSync(out)).toBe(false);
    expect(consoleText()).toContain('traces carry different enabled languages');
  });
});

/**
 * The calls block on a fixed synthetic record of 856 calls (four transforms, 214 each, region dub1, a few error and timeout
 * outcomes, no text), with the arguments of plan 06-52: the file and the console are byte-identical to the tool as registered
 * by plan 06-51 (sha256 of its output on this record, made with the registered copy before plan 06-57 changed the tool).
 * Amendment 3 (2026-12-02) leaves both hashes unchanged.
 */
describe('the calls block is unchanged by plan 06-57 and by Amendment 3', () => {
  const REGISTERED_OUTPUT_SHA256 = '261773ff185c0df4de118f2f0a5c71351732a41b1ca5c0922470cb494fd06e0a';
  const REGISTERED_CONSOLE_SHA256 = 'f11b1d2bac735449413b4cbbd4274bf0a3139dac98d35ed8446f0c5f2db036dd';

  function syntheticCalls(): QueryLlmCallRecord[] {
    const transforms = ['condense', 'translate', 'decompose', 'expand'];
    const rows: QueryLlmCallRecord[] = [];
    for (let index = 0; index < 856; index += 1) {
      const transform = transforms[index % 4]!;
      const outcome: QueryLlmCallRecord['outcome'] = index % 97 === 5 ? 'error' : index % 89 === 7 ? 'timeout' : 'ok';
      const wall = outcome === 'timeout' ? 2400 : 350 + ((index * 37) % 1700);
      rows.push({
        seq: index + 1,
        transform,
        model: MODEL,
        wall_ms: wall,
        input_tokens: outcome === 'ok' ? 120 + (index % 40) : null,
        output_tokens: outcome === 'ok' ? 18 + (index % 25) : null,
        outcome,
        region: 'dub1',
      });
    }
    return rows;
  }

  test('856 records, --drop-first 3, the four limits of plan 06-52: output and console hashes equal the registered tool', () => {
    const calls = writeLines('calls.jsonl', syntheticCalls());
    const out = path.join(tmp, 'calls-block', 'stats.json');
    const code = runQueryLlmStats(['--calls', calls, '--out', out, '--drop-first', '3', '--limits', 'condense=600,translate=600,expand=700,decompose=800']);
    expect(code).toBe(0);
    const hash = (text: string) => crypto.createHash('sha256').update(text).digest('hex');
    expect(hash(fs.readFileSync(out, 'utf8'))).toBe(REGISTERED_OUTPUT_SHA256);
    expect(hash(consoleText())).toBe(REGISTERED_CONSOLE_SHA256);
  });
});

describe('numbers only (T-06-96)', () => {
  function fullRun(markerEverywhere: boolean): { code: number; out: string } {
    const text = markerEverywhere ? `${MARKER} synthetic question` : 'synthetic question';
    const itemId = markerEverywhere ? `item-${MARKER}-1` : 'item-1';
    const category = markerEverywhere ? `cat-${MARKER}` : 'cat_a';
    const extra = markerEverywhere ? { error_kind: MARKER, target_language: MARKER, note: MARKER } : {};
    const calls = writeLines('calls.jsonl', [
      rec(1, 'condense', 400, 'ok', { ...extra, region: 'dub1' }),
      rec(2, 'decompose', 900, 'ok', { ...extra, region: 'dub1' }),
      rec(3, 'expand', 1500, 'timeout', { ...extra, region: 'dub1' }),
    ]);
    const traces = writeLines('traces.jsonl', [
      {
        ...trace(itemId, {
          text,
          subQuestions: [`${MARKER} part one`, `${MARKER} part two`],
          expand: 'ok',
          expanded: [`${MARKER} variant`],
          counts: { decompose: { language_dropped: 1 } },
          skipped: [{ transform: 'expand', reason: 'protected_token_lost' }],
          protectedTokens: markerEverywhere ? [MARKER] : [],
        }),
      },
    ]);
    const goldenFile = writeLines('golden.jsonl', [
      { ...golden(itemId, category, LATIN), question: text, expected_answer: text, tags: [MARKER] },
    ]);
    const out = path.join(tmp, 'out', 'stats.json');
    const code = runQueryLlmStats([
      '--calls',
      calls,
      '--out',
      out,
      '--limits',
      'condense=600,translate=600,expand=700,decompose=800,2000',
      '--drop-first',
      '0',
      '--traces',
      traces,
      '--golden',
      goldenFile,
      '--compound-categories',
      category,
      '--excluded-categories',
      'cat_c',
      '--max-sub-questions',
      '4',
    ]);
    return { code, out };
  }

  test('marker test: traces and records holding the marker in every text field give an output and a console without it', () => {
    const { code, out } = fullRun(true);
    expect(code).toBe(0);
    expect(fs.existsSync(out)).toBe(true);
    const written = fs.readFileSync(out, 'utf8');
    expect(written).not.toContain(MARKER);
    expect(consoleText()).not.toContain(MARKER);
    expect(consoleText()).toContain('condense');
    const parsed = JSON.parse(written);
    expect(parsed.decompose.groups.compound.n).toBe(1);
    expect(parsed.decompose.protected_token_lost_items).toBe(1);
  });

  test('the output validates against the tool schema and every string value is a short token', () => {
    const { code, out } = fullRun(false);
    expect(code).toBe(0);
    expect(fs.existsSync(out)).toBe(true);
    const parsed = JSON.parse(fs.readFileSync(out, 'utf8'));
    expect(QueryLlmStatsSchema.safeParse(parsed).success).toBe(true);
    expect(parsed.schema_version).toBe(1);
    expect(parsed.tool).toBe('query-llm-stats');
    expect(parsed.inputs.calls_sha256).toMatch(/^[a-f0-9]{64}$/);
    expect(parsed.inputs.traces_sha256).toMatch(/^[a-f0-9]{64}$/);
    expect(parsed.inputs.golden_sha256).toMatch(/^[a-f0-9]{64}$/);
    expect(parsed.inputs.calls_count).toBe(3);
    expect(parsed.region).toBe('dub1');
    expect(parsed.by_model[MODEL].by_transform.decompose.share_within).toEqual({ '800': 0, '2000': 1 });
    const strings: string[] = [];
    const walk = (value: unknown): void => {
      if (typeof value === 'string') strings.push(value);
      else if (Array.isArray(value)) value.forEach(walk);
      else if (value && typeof value === 'object') Object.values(value).forEach(walk);
    };
    walk(parsed);
    expect(strings.length).toBeGreaterThan(0);
    for (const value of strings) expect(value).toMatch(TOKEN);
  });
});
