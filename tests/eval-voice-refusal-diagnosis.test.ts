import { mkdtempSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import {
  classifyItem,
  DiagnosisError,
  diagnoseRuns,
  floorCurve,
  leverReading,
  verdictOf,
  type ClassCounts,
  type SliceMap,
  type TraceLite,
} from '../eval/harness/voice-refusal-diagnosis.mts';

function trace(partial: Partial<TraceLite> & { item_id: string }): TraceLite {
  return {
    refused: false,
    refusal_reason: null,
    refusal_origin: undefined,
    refusal: { decision: 'answer', basis: 'similarity_floor', reason: 'above_similarity_floor', threshold: 0.15, top_score: 0.3 },
    candidates: [{ similarity: 0.3 }],
    effective_config: { generator_model: null },
    ...partial,
  };
}

const refusedFloor = (id: string): TraceLite =>
  trace({
    item_id: id,
    refused: true,
    refusal_reason: 'below_similarity_floor',
    refusal: { decision: 'refuse', basis: 'similarity_floor', reason: 'below_similarity_floor', threshold: 0.15, top_score: 0.1 },
    candidates: [{ similarity: 0.1 }],
  });

const refusedAssembly = (id: string): TraceLite => trace({ item_id: id, refused: true, refusal_reason: 'no_relevant_context' });

function counts(partial: Partial<ClassCounts>): ClassCounts {
  return {
    both_refuse: 0,
    text_only_assembly_rule: 0,
    text_only_floor: 0,
    voice_floor_not_applied: 0,
    voice_only: 0,
    neither: 0,
    ...partial,
  };
}

function slices(overrides: Record<string, Partial<SliceMap[string]>> = {}): SliceMap {
  const base = { n: 40, correct_refusal_rate: 0.3, false_refusal_rate: 0.05, recall_at_5: 0.8, mrr: 0.7 };
  const out: SliceMap = { overall: { ...base, n: 120 }, 'language:en': { ...base }, 'language:it': { ...base } };
  for (const [key, value] of Object.entries(overrides)) out[key] = { ...(out[key] ?? base), ...value };
  return out;
}

describe('classifyItem (06.2-48)', () => {
  test('refused in both arms is both_refuse', () => {
    expect(classifyItem(refusedFloor('a'), refusedFloor('a'))).toBe('both_refuse');
  });

  test('text refused by the assembly fallback while voice answers is text_only_assembly_rule', () => {
    expect(classifyItem(trace({ item_id: 'a' }), refusedAssembly('a'))).toBe('text_only_assembly_rule');
  });

  test('text refused by the floor or the rerank threshold while voice answers is text_only_floor', () => {
    expect(classifyItem(trace({ item_id: 'a' }), refusedFloor('a'))).toBe('text_only_floor');
    const threshold = trace({ item_id: 'a', refused: true, refusal_reason: 'below_threshold' });
    expect(classifyItem(trace({ item_id: 'a' }), threshold)).toBe('text_only_floor');
  });

  test('voice with a scored candidate and no record, or a null threshold, is voice_floor_not_applied and wins', () => {
    const noRecord = trace({ item_id: 'a', refusal: null });
    expect(classifyItem(noRecord, refusedAssembly('a'))).toBe('voice_floor_not_applied');
    const nullThreshold = trace({
      item_id: 'a',
      refusal: { decision: 'not_applied', basis: 'similarity_floor', reason: 'x', threshold: null, top_score: 0.3 },
    });
    expect(classifyItem(nullThreshold, refusedFloor('a'))).toBe('voice_floor_not_applied');
    expect(classifyItem(nullThreshold, trace({ item_id: 'a' }))).toBe('voice_floor_not_applied');
  });

  test('a voice trace with zero candidates and a not_applied record is never voice_floor_not_applied', () => {
    const empty = trace({
      item_id: 'a',
      refused: true,
      refusal_reason: 'no_relevant_context',
      candidates: [],
      refusal: { decision: 'not_applied', basis: 'similarity_floor', reason: 'no_candidates', threshold: null, top_score: null },
    });
    expect(classifyItem(empty, refusedFloor('a'))).toBe('both_refuse');
    expect(classifyItem(empty, trace({ item_id: 'a' }))).toBe('voice_only');
  });

  test('voice refused and text answered is voice_only; neither refused is neither', () => {
    expect(classifyItem(refusedFloor('a'), trace({ item_id: 'a' }))).toBe('voice_only');
    expect(classifyItem(trace({ item_id: 'a' }), trace({ item_id: 'a' }))).toBe('neither');
  });

  test('a text refusal reason outside the closed list stops with text_refusal_reason_unclassified', () => {
    const scoped = trace({ item_id: 'item-x', refused: true, refusal_reason: 'out_of_scope' });
    expect(() => classifyItem(trace({ item_id: 'item-x' }), scoped)).toThrowError(DiagnosisError);
    try {
      classifyItem(trace({ item_id: 'item-x' }), scoped);
    } catch (error) {
      expect((error as DiagnosisError).code).toBe('text_refusal_reason_unclassified');
      expect((error as Error).message).toContain('item-x');
      expect((error as Error).message).toContain('out_of_scope');
    }
  });
});

describe('verdictOf (06.2-48)', () => {
  test('any voice_floor_not_applied item is voice_floor_defect', () => {
    expect(verdictOf(counts({ voice_floor_not_applied: 1, text_only_assembly_rule: 9 })).verdict).toBe('voice_floor_defect');
  });

  test('more assembly-rule items than floor items is assembly_rule_absent_on_voice', () => {
    expect(verdictOf(counts({ text_only_assembly_rule: 5, text_only_floor: 2 }))).toEqual({
      verdict: 'assembly_rule_absent_on_voice',
      tie: false,
    });
  });

  test('more floor items is weak_fixture_floor, and a tie reads weak_fixture_floor flagged tie', () => {
    expect(verdictOf(counts({ text_only_assembly_rule: 1, text_only_floor: 4 }))).toEqual({ verdict: 'weak_fixture_floor', tie: false });
    expect(verdictOf(counts({ text_only_assembly_rule: 3, text_only_floor: 3 }))).toEqual({ verdict: 'weak_fixture_floor', tie: true });
  });
});

describe('leverReading (06.2-48 registered rule)', () => {
  test('correct refusal +0.10 on overall with every other metric equal is worth_owner_decision', () => {
    expect(leverReading(slices(), slices({ overall: { correct_refusal_rate: 0.4 } }), 0.02).reading).toBe('worth_owner_decision');
  });

  test('the same gain with false refusal +0.03 on a language slice of n 12 is no_gain', () => {
    const voice = slices({ 'language:it': { n: 12 } });
    const lever = slices({ overall: { correct_refusal_rate: 0.4 }, 'language:it': { n: 12, false_refusal_rate: 0.08 } });
    expect(leverReading(voice, lever, 0.02).reading).toBe('no_gain');
  });

  test('the same rise on a slice of n 9 is ignored', () => {
    const voice = slices({ 'language:it': { n: 9 } });
    const lever = slices({ overall: { correct_refusal_rate: 0.4 }, 'language:it': { n: 9, false_refusal_rate: 0.08 } });
    const reading = leverReading(voice, lever, 0.02);
    expect(reading.reading).toBe('worth_owner_decision');
    expect(reading.slices).not.toContain('language:it');
  });

  test('a correct refusal gain of exactly the band is no_gain', () => {
    expect(leverReading(slices(), slices({ overall: { correct_refusal_rate: 0.32 } }), 0.02).reading).toBe('no_gain');
  });

  test('a listed slice missing in one arm is no_gain', () => {
    const lever = slices({ overall: { correct_refusal_rate: 0.4 } });
    delete lever['language:it'];
    expect(leverReading(slices(), lever, 0.02).reading).toBe('no_gain');
  });
});

describe('floorCurve (06.2-48, report-only)', () => {
  test('one sorted row per distinct top score with correct and false refusal at that floor', () => {
    const rows = floorCurve([
      { top_score: 0.3, answerable: true },
      { top_score: 0.1, answerable: false },
      { top_score: 0.2, answerable: false },
      { top_score: 0.2, answerable: true },
      { top_score: null, answerable: false },
    ]);
    expect(rows.map((row) => row.floor)).toEqual([0.1, 0.2, 0.3]);
    // floor 0.2: refused when top < 0.2 or no candidate; no-answer: 0.1 and null refused of 3; answerable: none of 2
    expect(rows[1]).toEqual({ floor: 0.2, correct_refusal_rate: 2 / 3, false_refusal_rate: 0 });
    expect(rows[2]).toEqual({ floor: 0.3, correct_refusal_rate: 1, false_refusal_rate: 0.5 });
  });
});

describe('diagnoseRuns (06.2-48)', () => {
  const golden = [
    { id: 'na-1', answerable: false, question: 'A synthetic question about the blue widget?' },
    { id: 'na-2', answerable: false, question: 'Another neutral question?' },
    { id: 'ans-1', answerable: true, question: 'A neutral answerable question?' },
  ];

  function runDir(root: string, name: string, traces: TraceLite[], generator: string | null = null): string {
    const dir = join(root, name);
    mkdirSync(dir, { recursive: true });
    const lines = traces.map((row) =>
      JSON.stringify({
        ...row,
        query: 'A synthetic question about the blue widget?',
        candidates: row.candidates.map((candidate, index) => ({
          chunk_id: `c${index}`,
          document_id: 'd1',
          content: 'SECRET_CHUNK_TEXT the blue widget is round.',
          has_image: false,
          rank: index + 1,
          similarity: candidate.similarity,
        })),
        effective_config: {
          deployment_mode: 'single',
          embedding_model: 'fixture',
          endpoint_version: '1',
          generator_model: row.effective_config.generator_model,
          rag_env: {},
          rag_prompt_sha256: {},
        },
        answer: 'SECRET_ANSWER_TEXT',
      }),
    );
    writeFileSync(join(dir, 'traces.jsonl'), `${lines.join('\n')}\n`);
    const block = { correct_refusal_rate: { n: 2, value: 0.5 }, false_refusal_rate: { n: 1, value: 0 }, recall_at_5: { n: 1, value: 1 }, mrr: { n: 1, value: 1 } };
    writeFileSync(join(dir, 'report.json'), JSON.stringify({ overall: block, by_language: { en: block } }));
    writeFileSync(join(dir, 'run.json'), JSON.stringify({ request_options: generator ? { generator_model: generator } : {} }));
    return dir;
  }

  function setup(textGenerator: string | null = null, textTraces?: TraceLite[]) {
    const root = mkdtempSync(join(tmpdir(), 'voice-refusal-'));
    const withModel = (rows: TraceLite[]) =>
      rows.map((row) => ({ ...row, effective_config: { generator_model: textGenerator ?? row.effective_config.generator_model } }));
    const voice = runDir(root, 'voice', [trace({ item_id: 'na-1' }), refusedFloor('na-2'), trace({ item_id: 'ans-1' })]);
    const text = runDir(
      root,
      'text',
      withModel(textTraces ?? [refusedAssembly('na-1'), refusedFloor('na-2'), trace({ item_id: 'ans-1' })]),
      textGenerator,
    );
    const goldenPath = join(root, 'golden.jsonl');
    writeFileSync(goldenPath, `${golden.map((row) => JSON.stringify(row)).join('\n')}\n`);
    return { root, voice, text, goldenPath };
  }

  test('a null text generator is classified; the output carries the generator, the exclusion count and no text field', () => {
    const { voice, text, goldenPath } = setup();
    const out = diagnoseRuns({ voice, text, golden: goldenPath, band: 0.02 });
    expect(out.text_generator_model).toBeNull();
    expect(out.excluded_model_refusal).toBe(0);
    expect(out.counts.text_only_assembly_rule).toBe(1);
    expect(out.counts.both_refuse).toBe(1);
    expect(out.verdict).toBe('assembly_rule_absent_on_voice');
    const serialized = JSON.stringify(out);
    expect(serialized).not.toContain('SECRET');
    expect(serialized).not.toContain('blue widget');
  });

  test('a real text generator stops with text_arm_generator_present', () => {
    const { voice, text, goldenPath } = setup('vendor/real-model');
    expect(() => diagnoseRuns({ voice, text, golden: goldenPath, band: 0.02 })).toThrowError(/text_arm_generator_present/);
  });

  test('an answered answerable text trace outside the classes is counted, not an error; a no-answer one is', () => {
    const answered = { ...trace({ item_id: 'ans-1' }), effective_config: { generator_model: 'vendor/real-model' } };
    const { voice, text, goldenPath } = setup(null, [refusedAssembly('na-1'), refusedFloor('na-2'), answered]);
    const out = diagnoseRuns({ voice, text, golden: goldenPath, band: 0.02 });
    expect(out.text_generator_model).toBeNull();
    expect(out.text_answered_outside_classes).toEqual({ count: 1, item_ids: ['ans-1'] });
    const noAnswer = { ...refusedAssembly('na-1'), effective_config: { generator_model: 'vendor/real-model' } };
    const second = setup(null, [noAnswer, refusedFloor('na-2'), trace({ item_id: 'ans-1' })]);
    expect(() => diagnoseRuns({ voice: second.voice, text: second.text, golden: second.goldenPath, band: 0.02 })).toThrowError(
      /text_arm_generator_present/,
    );
  });

  test('a harness fake generator passes and model_relevance refusals leave the class counts', () => {
    const fake = 'fake/rule-following-v1';
    const modelRefused = { ...refusedAssembly('na-1'), refusal_origin: 'model_relevance' as const };
    const { voice, text, goldenPath } = setup(fake, [modelRefused, refusedFloor('na-2'), trace({ item_id: 'ans-1' })]);
    const out = diagnoseRuns({ voice, text, golden: goldenPath, band: 0.02 });
    expect(out.text_generator_model).toBe(fake);
    expect(out.excluded_model_refusal).toBe(1);
    expect(out.counts.text_only_assembly_rule).toBe(0);
    expect(out.items.find((row) => row.item_id === 'na-1')?.class).toBe('excluded_model_refusal');
  });

  test('the lever arm is never classified: a lever trace with a null threshold yields no voice_floor_not_applied', () => {
    const { root, voice, text, goldenPath } = setup();
    const nullThreshold = (id: string) =>
      trace({ item_id: id, refusal: { decision: 'answer', basis: 'legacy_rule', reason: 'kept', threshold: null, top_score: 0.3 } });
    const lever = runDir(root, 'lever', [nullThreshold('na-1'), nullThreshold('na-2'), nullThreshold('ans-1')]);
    const out = diagnoseRuns({ voice, text, lever, golden: goldenPath, band: 0.02 });
    expect(out.counts.voice_floor_not_applied).toBe(0);
    expect(out.verdict).not.toBe('voice_floor_defect');
  });

  test('an item present in one arm only is an error', () => {
    const { voice, text, goldenPath } = setup();
    const lines = readFileSync(join(text, 'traces.jsonl'), 'utf8').trim().split('\n').slice(0, 2);
    writeFileSync(join(text, 'traces.jsonl'), `${lines.join('\n')}\n`);
    expect(() => diagnoseRuns({ voice, text, golden: goldenPath, band: 0.02 })).toThrowError(/one arm only/);
  });
});
