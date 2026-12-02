import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { resetLanguageRegistryForTests, setLanguageRegistryForTests } from '@/lib/rag/lang/registry';
import { resolveQueryLanguage, type ResolveQueryLanguageInput } from '@/lib/rag/lang/resolve-query-language';

const PARAMS = JSON.parse(readFileSync(join(process.cwd(), 'eval/config/query-params.json'), 'utf8')) as {
  language_confidence_threshold: number;
  langid_timeout_ms: number;
};
const ENABLED = ['zh', 'en', 'it'];

function resolve(text: string, over: Partial<ResolveQueryLanguageInput> = {}) {
  return resolveQueryLanguage({ text, enabled: ENABLED, primary: 'en', profile: 'chat', params: PARAMS, ...over });
}

function rawRegistry(): { packs: Array<Record<string, unknown>> } {
  return JSON.parse(readFileSync(join(process.cwd(), 'config/rag/language-packs.json'), 'utf8')) as { packs: Array<Record<string, unknown>> };
}

const CHANGED_CLASS = [
  '示例模块2024版的日志在哪里',
  '示例模块的日志保留30天吗？超过100条怎么办？',
  '示例ORD-2024-00123的状态',
  '那个ERR_TIMEOUT怎么修？',
  '你好.请问示例模块的日志在哪里',
  '示例模块(测试)的日志在哪里',
  '示例模块的日志占用了50%的空间吗',
  '第3步',
];

describe('A-20 changed class: a code token holding letters of an unspaced registry script', () => {
  it.each(CHANGED_CLASS)('%s gives the Han-script language from the detector', async (text) => {
    expect(await resolve(text)).toMatchObject({ language: 'zh', source: 'detector' });
  });

  it('a previous-turn hint for another language does not win over a confident detection', async () => {
    expect(await resolve('示例模块的日志保留30天吗？超过100条怎么办？', { previousTurnLanguage: 'it' })).toMatchObject({
      language: 'zh',
      source: 'detector',
    });
  });
});

describe('A-20 spaced-form equality', () => {
  const PAIRS: Array<[string, string]> = [
    ['第3步的示例模块怎么配置', '第 3 步的示例模块怎么配置'],
    ['示例模块2024版的日志在哪里', '示例模块 2024 版的日志在哪里'],
    ['示例模块的日志保留30天吗？超过100条怎么办？', '示例模块的日志保留 30 天吗 ？ 超过 100 条怎么办 ？'],
    ['示例ORD-2024-00123的状态', '示例 ORD-2024-00123 的状态'],
    ['那个ERR_TIMEOUT怎么修？', '那个 ERR_TIMEOUT 怎么修？'],
    ['你好.请问示例模块的日志在哪里', '你好 . 请问示例模块的日志在哪里'],
    ['示例模块(测试)的日志在哪里', '示例模块 ( 测试 ) 的日志在哪里'],
    ['示例模块的日志占用了50%的空间吗', '示例模块的日志占用了 50% 的空间吗'],
    ['第3步', '第 3 步'],
  ];

  it.each(PAIRS)('%s resolves exactly as %s', async (glued, spaced) => {
    expect(await resolve(glued)).toEqual(await resolve(spaced));
  });
});

describe('A-20: D-17 rules that still decide', () => {
  it('mixed scripts without a dominant one: equal to the spaced form, primary without a hint', async () => {
    const glued = await resolve('示例模块的timeout设成30秒可以吗');
    expect(glued).toEqual(await resolve('示例模块的 timeout 设成 30 秒可以吗'));
    expect(glued).toMatchObject({ language: 'en', source: 'primary' });
  });

  it('mixed scripts without a dominant one: the previous turn answers', async () => {
    expect(await resolve('示例模块的timeout设成30秒可以吗', { previousTurnLanguage: 'zh' })).toMatchObject({
      language: 'zh',
      source: 'previous_turn',
    });
  });

  it('code-dominated text stays low confidence', async () => {
    expect(await resolve('错误ERR_42 E_TIMEOUT 0x1F sample_module.timeout', { uiLanguage: 'it' })).toMatchObject({
      language: 'it',
      source: 'ui_language',
    });
  });
});

describe('A-20: bare code tokens skip detection as before', () => {
  it.each(['X-200', 'ORD-2024-00123', 'v2.3.1', '3'])('%s gives the primary language with confidence 0', async (text) => {
    expect(await resolve(text)).toEqual({ language: 'en', confidence: 0, source: 'primary' });
  });

  it('SKU_12345 with a UI language falls to the UI language', async () => {
    expect(await resolve('SKU_12345', { uiLanguage: 'zh' })).toMatchObject({ language: 'zh', source: 'ui_language' });
  });

  it('A123 B456 with a previous turn falls to the previous turn', async () => {
    expect(await resolve('A123 B456', { previousTurnLanguage: 'it' })).toMatchObject({ language: 'it', source: 'previous_turn' });
  });
});

describe('A-20: Latin-script sentences with digits are as before', () => {
  it.each([
    ['come si configura il modulo di prova nella versione 3', 'it'],
    ['quanti giorni restano i log del modulo di prova dopo il 2024', 'it'],
    ['what is the status of the sample module after 3 failed attempts', 'en'],
    ['what is the status of order ORD-2024-00123 in the sample module', 'en'],
  ])('%s gives %s from the detector', async (text, language) => {
    expect(await resolve(text)).toMatchObject({ language, source: 'detector' });
  });

  it('a short Latin-script text with a glued digit falls to the previous turn', async () => {
    expect(await resolve('stato del modulo3', { previousTurnLanguage: 'it' })).toMatchObject({ language: 'it', source: 'previous_turn' });
  });
});

describe('A-20: mixed-script neighbours are as before', () => {
  it('spaced Han and Latin words without a dominant script fall to the previous turn', async () => {
    expect(await resolve('如何 配置 sample gateway', { previousTurnLanguage: 'zh' })).toMatchObject({ language: 'zh', source: 'previous_turn' });
  });

  it('a Latin word glued to Han letters without a code character falls to the UI language', async () => {
    expect(await resolve('API文档在哪里', { uiLanguage: 'zh' })).toMatchObject({ language: 'zh', source: 'ui_language' });
  });

  it.each([
    ['where is the 日志3 file for this module', 'en'],
    ['dove si trova il file 日志2024 del modulo', 'it'],
  ])('%s keeps the Latin-script language %s from the detector', async (text, language) => {
    expect(await resolve(text)).toMatchObject({ language, source: 'detector' });
  });

  it('a full-width digit was never a code character', async () => {
    expect(await resolve('把第３步的参数改成多少')).toMatchObject({ language: 'zh', source: 'detector' });
  });

  it('stated consequence: a path or identifier holding Han-script letters contributes them as prose', async () => {
    expect(await resolve('文档/报告2024.pdf')).toMatchObject({ language: 'zh', source: 'detector' });
    expect(await resolve('配置_文件')).toMatchObject({ language: 'zh', source: 'detector' });
  });
});

describe('A-20: enabled languages and profiles decide', () => {
  it('without the Han-script language enabled the primary language answers', async () => {
    expect(await resolve('第3步的示例模块怎么配置', { enabled: ['en', 'it'] })).toMatchObject({ language: 'en', source: 'primary' });
  });

  it('one enabled language skips detection', async () => {
    expect(await resolve('第3步的示例模块怎么配置', { enabled: ['zh'], primary: 'zh' })).toEqual({
      language: 'zh',
      confidence: 1,
      source: 'single_language',
    });
  });

  it('the voice profile resolves the same way', async () => {
    expect(await resolve('第3步的示例模块怎么配置', { profile: 'voice' })).toMatchObject({ language: 'zh', source: 'detector' });
  });
});

describe('A-20: the rule reads the registry', () => {
  afterEach(() => {
    resetLanguageRegistryForTests();
  });

  it('with no pack declaring an unspaced method the old result comes back; after the reset the rule applies again', async () => {
    const raw = rawRegistry();
    for (const pack of raw.packs) pack.segmentation = 'whitespace';
    setLanguageRegistryForTests(raw);
    expect(await resolve('第3步的示例模块怎么配置')).toMatchObject({ language: 'en', source: 'primary' });
    resetLanguageRegistryForTests();
    expect(await resolve('第3步的示例模块怎么配置')).toMatchObject({ language: 'zh', source: 'detector' });
  });

  it('a script value the regex engine rejects is left out and the resolver does not throw', async () => {
    const raw = rawRegistry();
    const han = raw.packs.find((pack) => pack.segmentation !== null && pack.segmentation !== 'whitespace');
    expect(han).toBeDefined();
    raw.packs.push({ ...structuredClone(han!), code: 'qaa', script: 'Jpan' });
    setLanguageRegistryForTests(raw);
    await expect(resolve('第3步的示例模块怎么配置')).resolves.toMatchObject({ language: 'zh', source: 'detector' });
  });
});

describe('A-20: golden items by id under the eval pins', () => {
  const env = JSON.parse(readFileSync(join(process.cwd(), 'eval/config/rag-eval-env.json'), 'utf8')) as Record<string, string>;
  const enabled = String(env.RAG_SUPPORTED_LANGUAGES).split(',');
  const primary = env.RAG_PRIMARY_LANGUAGE!;
  const golden = new Map(
    readFileSync(join(process.cwd(), 'eval/fixtures/golden.jsonl'), 'utf8')
      .split('\n')
      .filter((line) => line.trim() !== '')
      .map((line) => JSON.parse(line) as { id: string; question: string })
      .map((item) => [item.id, item.question] as const),
  );
  const resolveItem = (id: string) => {
    const question = golden.get(id);
    expect(question, id).toBeDefined();
    return resolveQueryLanguage({ text: question!, enabled, primary, profile: 'eval', params: PARAMS });
  };

  it.each([
    'zh-implicit-condition-002',
    'zh-implicit-condition-003',
    'zh-implicit-condition-004',
    'zh-multi-step-calc-013',
    'zh-multi-step-calc-014',
  ])('repaired: %s gives the Han-script language from the detector', async (id) => {
    expect(await resolveItem(id)).toMatchObject({ language: 'zh', source: 'detector' });
  });

  it.each([
    'xl-zh-en-01',
    'xl-zh-en-02',
    'xl-zh-it-02',
    'zh-typo-002',
    'zh-identifier-near-miss-011',
    'zh-scoped-compound-004',
    'zh-scoped-compound-005',
    'zh-scoped-compound-006',
  ])('characterization of the unchanged D-17 rules: %s still gives the primary language', async (id) => {
    expect(await resolveItem(id)).toMatchObject({ language: primary, source: 'primary' });
  });
});

describe('A-23: known limits of the A-20 rule, pinned as the resolver returns them (not repaired)', () => {
  const env = JSON.parse(readFileSync(join(process.cwd(), 'eval/config/rag-eval-env.json'), 'utf8')) as Record<string, string>;
  const evalEnabled = String(env.RAG_SUPPORTED_LANGUAGES).split(',');
  const evalPrimary = env.RAG_PRIMARY_LANGUAGE!;
  const resolveEval = (text: string, primary: string) =>
    resolveQueryLanguage({ text, enabled: evalEnabled, primary, profile: 'eval', params: PARAMS });

  it('the eval pins enable the Han-, English- and Italian-script languages', () => {
    expect([...evalEnabled].sort()).toEqual(['en', 'it', 'zh']);
    expect(evalPrimary).toBe('en');
  });

  describe('known limit (A-23 (3), review 06-58 WR-01): a Latin-script question with a longer glued Han-script token holding a code character falls to the primary language', () => {
    it('with a digit: primary it, source primary', async () => {
      expect(await resolveEval('what is the status of 示例模块的日志文件配置项3', 'it')).toEqual({
        language: 'it',
        confidence: 0.6336206896551724,
        source: 'primary',
      });
    });

    it('contrast, the no-digit form: the same result (spaced-form invariant)', async () => {
      expect(await resolveEval('what is the status of 示例模块的日志文件配置项', 'it')).toEqual({
        language: 'it',
        confidence: 0.6336206896551724,
        source: 'primary',
      });
    });

    it('the second review scenario, with and without a digit: primary it, source primary', async () => {
      const expected = { language: 'it', confidence: 0.5121951219512195, source: 'primary' };
      expect(await resolveEval('what is the status of the sample module 示例模块的日志文件3', 'it')).toEqual(expected);
      expect(await resolveEval('what is the status of the sample module 示例模块的日志文件', 'it')).toEqual(expected);
    });
  });

  describe('known limit (A-21 (4) partial; A-23 (4), review 06-58 WR-02): a Han-script name joined to a Latin extension or key by . or : without a digit keeps falling back', () => {
    it.each([
      ['请打开报告.pdf', 0.765625],
      ['把配置.yaml改成什么', 0.7727272727272727],
      ['文档/报告.pdf', 0.7321428571428571],
      ['模块:value', 0.5535714285714286],
    ])('%s gives the primary language with confidence %s', async (text, confidence) => {
      const expected = { language: 'en', confidence, source: 'primary' };
      expect(await resolve(text)).toEqual(expected);
      expect(await resolveEval(text, evalPrimary)).toEqual(expected);
    });

    it('contrast: with a digit the path counts as Chinese evidence (the A-20 stated consequence)', async () => {
      expect(await resolve('文档/报告2024.pdf')).toMatchObject({ language: 'zh', source: 'detector' });
    });
  });

  describe('note (A-23 (5), review 06-58 IN-03): Japanese text with a digit resolves to the Han-script registry language', () => {
    it('ログ3件の設定 gives zh from the detector, as its no-digit form does', async () => {
      const expected = { language: 'zh', confidence: 1, source: 'detector' };
      expect(await resolve('ログ3件の設定')).toEqual(expected);
      expect(await resolve('ログの設定')).toEqual(expected);
    });

    it('contrast: Hangul is not in the unspaced class, so the Korean form keeps the primary language with confidence 0', async () => {
      expect(await resolve('로그3건 설정')).toEqual({ language: 'en', confidence: 0, source: 'primary' });
    });
  });
});
