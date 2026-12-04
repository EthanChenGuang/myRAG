import { describe, expect, expectTypeOf, it } from 'vitest';
import {
  checkCondensed,
  checkSubQuestions,
  checkSubQuestionsWithCompleteness,
  checkVariant,
  DEFAULT_POST_CHECK_LIMITS,
  isOtherLanguage,
  type CondensedCheck,
  type SubQuestionsCheck,
  type VariantCheck,
} from '@/lib/rag/query/post-checks';
import { rewriteReferenceLanguage } from '@/lib/rag/query/rewrite-language';

const LIMITS = DEFAULT_POST_CHECK_LIMITS;

describe('checkVariant', () => {
  it('drops a variant that loses a protected token', () => {
    const result = checkVariant(
      { kind: 'expand', text: 'fix the timeout error', input: 'how do I fix ERR_TIMEOUT', protectedTokens: ['ERR_TIMEOUT'] },
      LIMITS,
    );
    expect(result).toEqual({ ok: false, skip: { kind: 'expand', reason: 'protected_token_lost' } });
  });

  it('keeps a variant that keeps every protected token verbatim', () => {
    const text = 'how to fix ERR_TIMEOUT on device AB12';
    const result = checkVariant(
      { kind: 'translate', text, input: 'come risolvo ERR_TIMEOUT su AB12', protectedTokens: ['ERR_TIMEOUT', 'AB12'] },
      LIMITS,
    );
    expect(result).toEqual({ ok: true, text });
  });

  it('is case-sensitive: a lower-cased code counts as lost', () => {
    const result = checkVariant(
      { kind: 'expand', text: 'fix err_timeout', input: 'fix ERR_TIMEOUT', protectedTokens: ['ERR_TIMEOUT'] },
      LIMITS,
    );
    expect(result.ok).toBe(false);
  });

  it('drops a variant over the absolute character cap', () => {
    const input = 'x'.repeat(200);
    const result = checkVariant({ kind: 'expand', text: 'y'.repeat(501), input, protectedTokens: [] }, LIMITS);
    expect(result).toEqual({ ok: false, skip: { kind: 'expand', reason: 'length' } });
    expect(checkVariant({ kind: 'expand', text: 'y'.repeat(500), input, protectedTokens: [] }, LIMITS).ok).toBe(true);
  });

  it('drops a variant longer than 4 times a short input', () => {
    const input = 'warranty?';
    const result = checkVariant({ kind: 'expand', text: 'w'.repeat(input.length * 4 + 1), input, protectedTokens: [] }, LIMITS);
    expect(result).toEqual({ ok: false, skip: { kind: 'expand', reason: 'length' } });
    expect(checkVariant({ kind: 'expand', text: 'w'.repeat(input.length * 4), input, protectedTokens: [] }, LIMITS).ok).toBe(true);
  });

  it('counts characters as code points, not UTF-16 units', () => {
    const input = '保修多久';
    const text = '𠀀'.repeat(16);
    expect(checkVariant({ kind: 'translate', text, input, protectedTokens: [] }, LIMITS).ok).toBe(true);
  });

  it('drops an empty or blank variant', () => {
    expect(checkVariant({ kind: 'expand', text: '   ', input: 'warranty', protectedTokens: [] }, LIMITS)).toEqual({
      ok: false,
      skip: { kind: 'expand', reason: 'empty' },
    });
  });

  it('exempts HyDE passages from the protected-token check (A-10) and from the ratio cap', () => {
    const passage = 'The device reports a timeout when the network does not answer within thirty seconds.';
    const result = checkVariant({ kind: 'hyde', text: passage, input: 'ERR_TIMEOUT?', protectedTokens: ['ERR_TIMEOUT'] }, LIMITS);
    expect(result).toEqual({ ok: true, text: passage });
  });

  it('still caps HyDE passages at the absolute character limit', () => {
    const result = checkVariant({ kind: 'hyde', text: 'p'.repeat(501), input: 'q', protectedTokens: [] }, LIMITS);
    expect(result).toEqual({ ok: false, skip: { kind: 'hyde', reason: 'length' } });
  });

  it('reads caps from the limits argument', () => {
    const result = checkVariant(
      { kind: 'expand', text: 'abcdefghijk', input: 'abcdefghij', protectedTokens: [] },
      { ...LIMITS, variantMaxChars: 10 },
    );
    expect(result).toEqual({ ok: false, skip: { kind: 'expand', reason: 'length' } });
  });
});

describe('checkCondensed', () => {
  it('treats a condensed query equal to the input after whitespace and case folding as pass-through', () => {
    const input = 'quanto dura la garanzia?';
    const result = checkCondensed({ text: ' Quanto  dura la garanzia? ', input, protectedTokens: [] }, LIMITS);
    expect(result).toEqual({ text: input, passThrough: true, skip: null });
  });

  it('uses the condensed text when it differs and passes the checks', () => {
    const result = checkCondensed(
      { text: 'Quanto dura la garanzia in Italia?', input: "E per l'Italia?", protectedTokens: [] },
      LIMITS,
    );
    expect(result).toEqual({ text: 'Quanto dura la garanzia in Italia?', passThrough: false, skip: null });
  });

  it('falls back to the input when the condensed query loses a protected token', () => {
    const input = '那个 ERR_TIMEOUT 怎么修？';
    const result = checkCondensed({ text: '路由器超时错误怎么修？', input, protectedTokens: ['ERR_TIMEOUT'] }, LIMITS);
    expect(result).toEqual({ text: input, passThrough: false, skip: { kind: 'condense', reason: 'protected_token_lost' } });
  });

  it('falls back to the input when the condensed query is too long', () => {
    const input = 'and AB12?';
    const result = checkCondensed({ text: `AB12 ${'z'.repeat(60)}`, input, protectedTokens: ['AB12'] }, LIMITS);
    expect(result).toEqual({ text: input, passThrough: false, skip: { kind: 'condense', reason: 'length' } });
  });
});

describe('checkSubQuestions', () => {
  const input = 'compare AB12 and AB13 battery, price, weight, size, colour and warranty';
  const tokens = ['AB12', 'AB13'];

  it('cuts to the cap and records the cut once', () => {
    const questions = ['battery', 'price', 'weight', 'size', 'colour', 'warranty'].map((f) => `AB12 vs AB13 ${f}`);
    const result = checkSubQuestions({ questions, input, protectedTokens: tokens }, LIMITS);
    expect(result.subQuestions).toEqual(questions.slice(0, 4));
    expect(result.notCompound).toBe(false);
    expect(result.skipped).toEqual([{ kind: 'decompose', reason: 'cap', count: 2 }]);
  });

  it('drops a sub-question that loses a protected token before applying the cap', () => {
    const questions = ['AB12 battery', 'ab-13 battery', 'AB13 price', 'AB12 weight', 'AB13 size', 'AB12 colour'];
    const result = checkSubQuestions({ questions, input, protectedTokens: tokens }, LIMITS);
    expect(result.subQuestions).toEqual(['AB12 battery', 'AB13 price', 'AB12 weight', 'AB13 size']);
    expect(result.skipped).toEqual([
      { kind: 'decompose', reason: 'protected_token_lost', index: 1 },
      { kind: 'decompose', reason: 'cap', count: 1 },
    ]);
  });

  it('keeps per-entity sub-questions of a comparison while together they cover every token', () => {
    const result = checkSubQuestions(
      { questions: ['What is the AB12 battery life?', 'What is the AB13 battery life?'], input, protectedTokens: tokens },
      LIMITS,
    );
    expect(result.subQuestions).toHaveLength(2);
    expect(result.skipped).toEqual([]);
  });

  it('discards the whole list when the kept sub-questions no longer cover every protected token', () => {
    const result = checkSubQuestions(
      { questions: ['What is the AB12 battery life?', 'What is the AB12 price?'], input, protectedTokens: tokens },
      LIMITS,
    );
    expect(result).toEqual({
      subQuestions: [],
      notCompound: false,
      skipped: [{ kind: 'decompose', reason: 'protected_token_lost' }],
    });
  });

  it('maps an empty list to not compound', () => {
    expect(checkSubQuestions({ questions: [], input, protectedTokens: tokens }, LIMITS)).toEqual({
      subQuestions: [],
      notCompound: true,
      skipped: [],
    });
  });

  it('maps a single question equal to the input to not compound', () => {
    const result = checkSubQuestions({ questions: [` ${input.toUpperCase()} `], input, protectedTokens: [] }, LIMITS);
    expect(result).toEqual({ subQuestions: [], notCompound: true, skipped: [] });
  });

  it('drops an over-long sub-question with reason length', () => {
    const result = checkSubQuestions(
      { questions: ['AB12 and AB13 price', `AB12 ${'q'.repeat(600)}`], input, protectedTokens: tokens },
      LIMITS,
    );
    expect(result.subQuestions).toEqual(['AB12 and AB13 price']);
    expect(result.skipped).toEqual([{ kind: 'decompose', reason: 'length', index: 1 }]);
  });
});

describe('A-13 language guard, duplicate drop and single-question rule', () => {
  const ZH_INPUT = '组件甲和组件乙有什么区别？';
  const ZH_A = '组件甲有哪些特点？';
  const ZH_B = '组件乙有哪些特点？';
  const EN_DRIFT = 'What are the features of the second component?';
  const IT_INPUT = 'Quali sono le regole del modulo campione per la zona alfa e per la zona beta?';
  const IT_A = 'Quali sono le regole del modulo campione per la zona alfa?';
  const IT_B = 'Quali sono le regole del modulo campione per la zona beta?';
  const EN_INPUT = 'compare the AB12 and AB13 price and size';
  const EN_TOKENS = ['AB12', 'AB13'];

  it('the default limits carry the committed language confidence threshold', () => {
    expect(LIMITS.languageConfidenceThreshold).toBe(0.6);
  });

  it('isOtherLanguage: confident, at or above the threshold and another language', () => {
    expect(isOtherLanguage(EN_DRIFT, 'zh', 0.6)).toBe(true);
    expect(isOtherLanguage(EN_DRIFT, 'en', 0.6)).toBe(false);
    expect(isOtherLanguage(ZH_A, 'zh', 0.6)).toBe(false);
    expect(isOtherLanguage('QX-1 QX-2', 'zh', 0.6)).toBe(false);
    expect(isOtherLanguage('il modulo the module', 'zh', 0.6)).toBe(false);
    expect(isOtherLanguage('battery life of unit', 'zh', 0.6)).toBe(false);
  });

  it('isOtherLanguage judges an item in the input\'s detected language like any other; only the input\'s own wording is exempt (06-57)', () => {
    const mixed = '请问 Zone Arden 的 Unit Heron、Zone Brevik 的 Unit Ibex 分别每隔多少天更换一次信号灯电池？';
    const part = '请问 Zone Arden 的 Unit Heron 每隔多少天更换一次信号灯电池？';
    expect(isOtherLanguage(part, 'en', 0.6)).toBe(true);
    expect(isOtherLanguage(part, 'en', 0.6, mixed)).toBe(true);
    expect(isOtherLanguage(part, rewriteReferenceLanguage(mixed, [], 'en'), 0.6, mixed)).toBe(false);
    expect(isOtherLanguage(` ${mixed} `, 'en', 0.6, mixed)).toBe(false);
    expect(isOtherLanguage(EN_DRIFT, 'zh', 0.6, ZH_INPUT)).toBe(true);
  });

  it('CR-01: a confident English pair under an Italian reference is dropped although the input reads as English', () => {
    const input = 'prezzo X-200 for 2024';
    const questions = ['What is the price of the X-200?', 'What is the X-200 price for 2024?'];
    const language = rewriteReferenceLanguage(input, ['X-200'], 'it');
    expect(language).toBe('it');
    expect(checkSubQuestions({ questions, input, protectedTokens: ['X-200'], language }, LIMITS)).toEqual({
      subQuestions: [],
      notCompound: false,
      skipped: [
        { kind: 'decompose', reason: 'language_mismatch', index: 0 },
        { kind: 'decompose', reason: 'language_mismatch', index: 1 },
      ],
    });
  });

  it('mixed script: under the reference every Chinese sub-question is kept and an English one among them is dropped', () => {
    const mixed = '请问 Zone Arden 的 Unit Heron、Zone Brevik 的 Unit Ibex 分别每隔多少天更换一次信号灯电池？';
    const first = '请问 Zone Arden 的 Unit Heron 每隔多少天更换一次信号灯电池？';
    const second = '请问 Zone Brevik 的 Unit Ibex 每隔多少天更换一次信号灯电池？';
    const english = 'How often is the beacon battery of Unit Heron in Zone Arden replaced?';
    const language = rewriteReferenceLanguage(mixed, [], 'en');
    expect(language).toBe('zh');
    expect(checkSubQuestions({ questions: [first, english, second], input: mixed, protectedTokens: [], language }, LIMITS)).toEqual({
      subQuestions: [first, second],
      notCompound: false,
      skipped: [{ kind: 'decompose', reason: 'language_mismatch', index: 1 }],
    });
  });

  it('checkVariant judges an expansion against the reference; translate and HyDE are not judged', () => {
    const mixed = '请问 Zone Arden 的 Unit Heron、Zone Brevik 的 Unit Ibex 分别每隔多少天更换一次信号灯电池？';
    const chinese = '请问 Zone Arden 的 Unit Heron 每隔多少天更换一次信号灯电池？';
    const english = 'How often is the beacon battery of Unit Heron in Zone Arden replaced?';
    const language = rewriteReferenceLanguage(mixed, [], 'en');
    expect(checkVariant({ kind: 'expand', text: english, input: mixed, protectedTokens: [], language }, LIMITS)).toEqual({
      ok: false,
      skip: { kind: 'expand', reason: 'language_mismatch' },
    });
    expect(checkVariant({ kind: 'expand', text: chinese, input: mixed, protectedTokens: [], language }, LIMITS)).toEqual({ ok: true, text: chinese });
    expect(checkVariant({ kind: 'expand', text: chinese, input: mixed, protectedTokens: [], language: 'en' }, LIMITS).ok).toBe(false);
    expect(checkVariant({ kind: 'translate', text: english, input: mixed, protectedTokens: [], language }, LIMITS)).toEqual({ ok: true, text: english });
    expect(checkVariant({ kind: 'hyde', text: english, input: mixed, protectedTokens: [], language }, LIMITS)).toEqual({ ok: true, text: english });
  });

  it('drops a sub-question in another language with language_mismatch and keeps the others in order', () => {
    const result = checkSubQuestions({ questions: [ZH_A, EN_DRIFT, ZH_B], input: ZH_INPUT, protectedTokens: [], language: 'zh' }, LIMITS);
    expect(result).toEqual({
      subQuestions: [ZH_A, ZH_B],
      notCompound: false,
      skipped: [{ kind: 'decompose', reason: 'language_mismatch', index: 1 }],
    });
  });

  it('keeps a sub-question without detection evidence, with a tie or below the threshold', () => {
    const questions = [ZH_A, 'QX-1 QX-2', 'il modulo the module', 'battery life of unit', ZH_B];
    const result = checkSubQuestions({ questions, input: ZH_INPUT, protectedTokens: [], language: 'zh' }, LIMITS);
    expect(result.subQuestions).toEqual(questions.slice(0, 4));
    expect(result.skipped).toEqual([{ kind: 'decompose', reason: 'cap', count: 1 }]);
  });

  it('drops a sub-question detected at exactly the threshold and keeps it just above', () => {
    const at = { ...LIMITS, languageConfidenceThreshold: 0.8 };
    const above = { ...LIMITS, languageConfidenceThreshold: 0.81 };
    const sub = { questions: [ZH_A, ZH_B, 'What is the size of the module?'], input: ZH_INPUT, protectedTokens: [], language: 'zh' };
    expect(checkSubQuestions(sub, at).skipped).toEqual([{ kind: 'decompose', reason: 'language_mismatch', index: 2 }]);
    expect(checkSubQuestions(sub, above).subQuestions).toHaveLength(3);
  });

  it('drops a later duplicate after NFC, trim, whitespace and case folding; the first is kept', () => {
    const questions = ['What is the AB12 price?', '  what is the   AB12 PRICE? ', 'What is the AB13 price?'];
    const result = checkSubQuestions({ questions, input: EN_INPUT, protectedTokens: EN_TOKENS, language: 'en' }, LIMITS);
    expect(result).toEqual({
      subQuestions: ['What is the AB12 price?', 'What is the AB13 price?'],
      notCompound: false,
      skipped: [{ kind: 'decompose', reason: 'duplicate', index: 1 }],
    });
  });

  it('keeps a sub-question equal to the input inside a longer list', () => {
    const questions = [EN_INPUT, 'What is the AB12 price?'];
    const result = checkSubQuestions({ questions, input: EN_INPUT, protectedTokens: EN_TOKENS, language: 'en' }, LIMITS);
    expect(result).toEqual({ subQuestions: questions, notCompound: false, skipped: [] });
  });

  it('an input without language is checked exactly as before', () => {
    expect(checkSubQuestions({ questions: [ZH_A, EN_DRIFT, ZH_B], input: ZH_INPUT, protectedTokens: [] }, LIMITS)).toEqual({
      subQuestions: [ZH_A, EN_DRIFT, ZH_B],
      notCompound: false,
      skipped: [],
    });
    const dup = ['What is the AB12 price?', 'what is the  AB12 price? ', 'What is the AB13 price?'];
    expect(checkSubQuestions({ questions: dup, input: EN_INPUT, protectedTokens: EN_TOKENS }, LIMITS).subQuestions).toEqual(dup);
    expect(checkSubQuestions({ questions: ['What is the AB12 and AB13 price?'], input: EN_INPUT, protectedTokens: EN_TOKENS }, LIMITS)).toEqual({
      subQuestions: ['What is the AB12 and AB13 price?'],
      notCompound: false,
      skipped: [],
    });
  });

  it('existing reasons come first: a length or protected-token failure keeps its reason when the language also differs', () => {
    const long = `What is the AB12 price of ${'the '.repeat(60)}module?`;
    const lost = 'What is the price of the second unit?';
    const result = checkSubQuestions(
      { questions: ['AB12 和 AB13 的价格', long, lost, 'AB13 的尺寸'], input: '比较 AB12 和 AB13 的价格和尺寸以及它们之间的所有其他相关的区别和不同点', protectedTokens: EN_TOKENS, language: 'zh' },
      LIMITS,
    );
    expect(result.skipped).toEqual([
      { kind: 'decompose', reason: 'length', index: 1 },
      { kind: 'decompose', reason: 'protected_token_lost', index: 2 },
    ]);
  });

  it('single rule: one rewritten question without a filter is not compound, with one internal skip', () => {
    const result = checkSubQuestions({ questions: [IT_A], input: IT_INPUT, protectedTokens: [], language: 'it' }, LIMITS);
    expect(result).toEqual({ subQuestions: [], notCompound: true, skipped: [{ kind: 'decompose', reason: 'single' }] });
  });

  it('single rule runs before the completeness repair: no repair and no completeness record with required terms', () => {
    const required = [
      { cls: 'scope', surface: 'zona alfa', forms: ['zona alfa'], verbatim: false },
      { cls: 'scope', surface: 'zona beta', forms: ['zona beta'], verbatim: false },
    ] as unknown as Parameters<typeof checkSubQuestionsWithCompleteness>[2];
    const result = checkSubQuestionsWithCompleteness({ questions: [IT_A], input: IT_INPUT, protectedTokens: [], language: 'it' }, LIMITS, required);
    expect(result).toEqual({ subQuestions: [], notCompound: true, skipped: [{ kind: 'decompose', reason: 'single' }] });
    expect('completeness' in result).toBe(false);
  });

  it('single rule: a lone sub-question that carries a proposed filter follows the Phase 6.2 path', () => {
    const result = checkSubQuestions(
      { questions: [IT_A], input: IT_INPUT, protectedTokens: [], language: 'it', carriesFilter: [true] },
      LIMITS,
    );
    expect(result).toEqual({ subQuestions: [IT_A], notCompound: false, skipped: [] });
  });

  it('single rule: one survivor after a drop is not compound and the drop stays recorded', () => {
    const result = checkSubQuestions({ questions: [IT_A, 'What are the rules of the sample module?'], input: IT_INPUT, protectedTokens: [], language: 'it' }, LIMITS);
    expect(result).toEqual({
      subQuestions: [],
      notCompound: true,
      skipped: [
        { kind: 'decompose', reason: 'language_mismatch', index: 1 },
        { kind: 'decompose', reason: 'single' },
      ],
    });
  });

  it('all sub-questions dropped for language: no sub-question, not "not compound", the drops recorded', () => {
    const result = checkSubQuestions(
      { questions: ['What are the rules of the alpha zone?', 'What are the rules of the beta zone?'], input: IT_INPUT, protectedTokens: [], language: 'it' },
      LIMITS,
    );
    expect(result).toEqual({
      subQuestions: [],
      notCompound: false,
      skipped: [
        { kind: 'decompose', reason: 'language_mismatch', index: 0 },
        { kind: 'decompose', reason: 'language_mismatch', index: 1 },
      ],
    });
  });

  it('06-57 review IN-02: a completeness repair in another language than the reference is dropped and counted; one in the reference is kept', () => {
    const input = '甲区和乙区以及北侧的价格分别是多少？';
    const kept = ['甲区的价格是多少？', '乙区的价格是多少？'];
    const englishScope = 'the north side of the building and the yard';
    const scope = (surface: string) => ({ cls: 'scope', surface, forms: [surface], verbatim: false });
    const required = [scope('甲区'), scope('乙区'), scope(englishScope)] as unknown as Parameters<typeof checkSubQuestionsWithCompleteness>[2];
    const clone = `${englishScope}的价格是多少？`;
    expect(isOtherLanguage(clone, 'zh', LIMITS.languageConfidenceThreshold, input)).toBe(true);

    const result = checkSubQuestionsWithCompleteness({ questions: kept, input, protectedTokens: [], language: 'zh' }, LIMITS, required);
    expect(result.subQuestions).toEqual(kept);
    expect(result.skipped).toEqual([{ kind: 'decompose', reason: 'language_mismatch' }]);
    expect(result.completeness?.action).toBe('added');

    const hanRequired = [scope('甲区'), scope('乙区'), scope('丙区')] as unknown as Parameters<typeof checkSubQuestionsWithCompleteness>[2];
    const repaired = checkSubQuestionsWithCompleteness({ questions: kept, input, protectedTokens: [], language: 'zh' }, LIMITS, hanRequired);
    expect(repaired.subQuestions).toEqual([...kept, '丙区的价格是多少？']);
    expect(repaired.skipped).toEqual([]);

    const unjudged = checkSubQuestionsWithCompleteness({ questions: kept, input, protectedTokens: [], language: undefined }, LIMITS, required);
    expect(unjudged.subQuestions).toEqual([...kept, clone]);
  });

  it('an empty list and a list whose only element equals the input stay not compound with no skip', () => {
    expect(checkSubQuestions({ questions: [], input: IT_INPUT, protectedTokens: [], language: 'it' }, LIMITS)).toEqual({
      subQuestions: [],
      notCompound: true,
      skipped: [],
    });
    expect(checkSubQuestions({ questions: [` ${IT_INPUT} `], input: IT_INPUT, protectedTokens: [], language: 'it' }, LIMITS)).toEqual({
      subQuestions: [],
      notCompound: true,
      skipped: [],
    });
    expect(checkSubQuestions({ questions: [IT_A, IT_B], input: IT_INPUT, protectedTokens: [], language: 'it' }, LIMITS).subQuestions).toEqual([IT_A, IT_B]);
  });

  it('checkVariant drops an expansion in another language after the existing checks', () => {
    expect(checkVariant({ kind: 'expand', text: 'What are the rules of the alpha zone?', input: IT_INPUT, protectedTokens: [], language: 'it' }, LIMITS)).toEqual({
      ok: false,
      skip: { kind: 'expand', reason: 'language_mismatch' },
    });
    expect(
      checkVariant({ kind: 'expand', text: 'What are the rules of the AB12 zone?', input: 'AB12 和 AB13 的规则有哪些不同之处', protectedTokens: ['AB13'], language: 'zh' }, LIMITS),
    ).toEqual({ ok: false, skip: { kind: 'expand', reason: 'protected_token_lost' } });
    expect(checkVariant({ kind: 'expand', text: IT_A, input: IT_INPUT, protectedTokens: [], language: 'it' }, LIMITS)).toEqual({ ok: true, text: IT_A });
    expect(checkVariant({ kind: 'expand', text: 'What are the rules of the alpha zone?', input: IT_INPUT, protectedTokens: [] }, LIMITS).ok).toBe(true);
  });

  it('translate and HyDE variants are never language-checked', () => {
    const english = 'What are the rules of the alpha zone?';
    expect(checkVariant({ kind: 'translate', text: english, input: IT_INPUT, protectedTokens: [], language: 'it' }, LIMITS)).toEqual({ ok: true, text: english });
    expect(checkVariant({ kind: 'hyde', text: english, input: IT_INPUT, protectedTokens: [], language: 'it' }, LIMITS)).toEqual({ ok: true, text: english });
  });
});

describe('post-check outputs carry query text and skip records only (D-15)', () => {
  type Forbidden = 'scope' | 'filters' | 'mode' | 'tools' | 'tenant' | 'tenantKey';
  type Keys<T> = T extends unknown ? keyof T : never;

  it('result types have no scope, filters, mode or tools key', () => {
    expectTypeOf<Extract<Keys<VariantCheck>, Forbidden>>().toEqualTypeOf<never>();
    expectTypeOf<Extract<Keys<CondensedCheck>, Forbidden>>().toEqualTypeOf<never>();
    expectTypeOf<Extract<Keys<SubQuestionsCheck>, Forbidden>>().toEqualTypeOf<never>();
  });

  it('runtime results expose only the documented keys', () => {
    const variant = checkVariant({ kind: 'expand', text: 'a', input: 'b', protectedTokens: [] }, LIMITS);
    const condensed = checkCondensed({ text: 'a', input: 'b', protectedTokens: [] }, LIMITS);
    const subs = checkSubQuestions({ questions: ['a', 'b'], input: 'a and b', protectedTokens: [] }, LIMITS);
    expect(Object.keys(variant).sort()).toEqual(['ok', 'text']);
    expect(Object.keys(condensed).sort()).toEqual(['passThrough', 'skip', 'text']);
    expect(Object.keys(subs).sort()).toEqual(['notCompound', 'skipped', 'subQuestions']);
  });

  it('ignores scope-like fields smuggled in through the input object', () => {
    const smuggled = { kind: 'expand', text: 'a', input: 'b', protectedTokens: [], scope: 'tenant-x', mode: 'bypass' } as const;
    const result = checkVariant(smuggled, LIMITS);
    expect(Object.keys(result).sort()).toEqual(['ok', 'text']);
  });
});
