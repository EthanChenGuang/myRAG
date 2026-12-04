import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';
import { detectLanguageWithConfidence } from '@/lib/rag/lang/detect';
import { detectScriptLanguage } from '@/lib/rag/lang/script-language';
import {
  getLanguageRegistry,
  resetLanguageRegistryForTests,
  setLanguageRegistryForTests,
} from '@/lib/rag/lang/registry';
import { scanProtected } from '@/lib/rag/query/protected';
import { isOtherLanguage, normalizeForCompare, rewriteReferenceLanguage } from '@/lib/rag/query/rewrite-language';

const goldenPath = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../eval/fixtures/golden.jsonl');
const registryPath = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../config/rag/language-packs.json');
const golden = new Map(
  readFileSync(goldenPath, 'utf8')
    .split('\n')
    .filter((line) => line.trim() !== '')
    .map((line) => JSON.parse(line) as { id: string; language: string; question: string })
    .map((item) => [item.id, item]),
);

function goldenItem(id: string): { id: string; language: string; question: string } {
  const item = golden.get(id);
  if (!item) throw new Error(`golden item ${id} missing`);
  return item;
}

const packs = getLanguageRegistry().packs;
const HAN = packs.find((pack) => pack.script === 'Hani')!.code;
const OTHER_SCRIPT = packs.filter((pack) => pack.script !== 'Hani').map((pack) => pack.code);
const [FIRST_OTHER, SECOND_OTHER] = OTHER_SCRIPT as [string, string];
const THRESHOLD = 0.6;

const MIXED_SCRIPT = ['zh-scoped-compound-004', 'zh-scoped-compound-005', 'zh-scoped-compound-006'];
const CROSS_LINGUAL = ['xl-en-zh-01', 'xl-en-zh-03', 'xl-en-zh-06', 'xl-it-zh-01', 'xl-it-zh-02', 'xl-it-zh-05'];

describe('detectScriptLanguage', () => {
  it('a Han-script text with no other-script detection stopword gives the Han-script registry language', () => {
    expect(detectScriptLanguage('组件甲的价格是多少？')).toBe(HAN);
    expect(detectScriptLanguage('请问 Zone Arden 的 Unit Heron 的价格是多少？')).toBe(HAN);
  });

  it('one detection stopword of another script language gives null', () => {
    expect(detectScriptLanguage('组件甲 the 价格是多少？')).toBeNull();
    expect(detectScriptLanguage('组件甲 della 价格是多少？')).toBeNull();
  });

  it('a text with no Han-script letter gives null', () => {
    expect(detectScriptLanguage('price list of the unit')).toBeNull();
    expect(detectScriptLanguage('prezzo listino unit')).toBeNull();
    expect(detectScriptLanguage('AB-12 2024')).toBeNull();
  });

  it('an empty text gives null', () => {
    expect(detectScriptLanguage('')).toBeNull();
    expect(detectScriptLanguage('   ')).toBeNull();
  });

  it('names the pack the detector names: for Han-script letters only it gives what detectLanguageWithConfidence gives', () => {
    for (const text of ['组件甲的价格是多少', '价格', '保修期']) {
      const detected = detectLanguageWithConfidence(text).language;
      expect(detected, text).not.toBeNull();
      expect(detectScriptLanguage(text), text).toBe(detected);
    }
  });
});

describe('detectScriptLanguage reads the registry', () => {
  function registryCopy(): { packs: Array<Record<string, unknown> & { code: string; script: string }> } {
    return JSON.parse(readFileSync(registryPath, 'utf8'));
  }

  afterEach(() => {
    resetLanguageRegistryForTests();
  });

  it('without its Han-script pack a Han-script text gives null; after the reset it gives the Han-script language again', () => {
    const copy = registryCopy();
    copy.packs = copy.packs.filter((pack) => pack.code !== HAN);
    setLanguageRegistryForTests(copy);
    expect(detectScriptLanguage('组件甲的价格是多少？')).toBeNull();
    resetLanguageRegistryForTests();
    expect(detectScriptLanguage('组件甲的价格是多少？')).toBe(HAN);
  });

  it('never throws on a registry script value the regex engine rejects', () => {
    const copy = registryCopy();
    const latin = copy.packs.find((pack) => pack.code === FIRST_OTHER)!;
    const unknownCode = 'qqq';
    expect(copy.packs.some((pack) => pack.code === unknownCode)).toBe(false);
    expect(() => new RegExp('\\p{Script=Jpan}', 'u')).toThrow();
    copy.packs = [{ ...structuredClone(latin), code: unknownCode, script: 'Jpan' }, ...copy.packs];
    setLanguageRegistryForTests(copy);
    expect(() => detectScriptLanguage('组件甲的价格是多少？')).not.toThrow();
    expect(detectScriptLanguage('组件甲的价格是多少？')).toBe(HAN);
  });
});

describe('rewriteReferenceLanguage', () => {
  it('the three mixed-script golden questions give the Han-script language for any other request language', () => {
    for (const id of MIXED_SCRIPT) {
      const item = goldenItem(id);
      const tokens = scanProtected(item.question).tokens;
      for (const request of OTHER_SCRIPT) {
        expect(rewriteReferenceLanguage(item.question, tokens, request), `${id} ${request}`).toBe(HAN);
      }
    }
  });

  it('the six cross-lingual golden questions give the request language that was passed', () => {
    for (const id of CROSS_LINGUAL) {
      const item = goldenItem(id);
      const tokens = scanProtected(item.question).tokens;
      expect(rewriteReferenceLanguage(item.question, tokens, item.language), id).toBe(item.language);
      for (const request of OTHER_SCRIPT) {
        expect(rewriteReferenceLanguage(item.question, tokens, request), `${id} ${request}`).toBe(request);
      }
    }
  });

  it('a Latin-script question whose only Han-script letters sit inside a protected token gives the request language', () => {
    const question = 'Prezzo listino "组件甲"?';
    const tokens = scanProtected(question).tokens;
    expect(tokens).toContain('组件甲');
    expect(rewriteReferenceLanguage(question, tokens, SECOND_OTHER)).toBe(SECOND_OTHER);
    expect(rewriteReferenceLanguage(question, [], SECOND_OTHER)).toBe(HAN);
  });

  it('a Han-script question whose only Latin letters are a protected code gives the Han-script language', () => {
    const question = 'IS-200 的保修期是多少？';
    expect(rewriteReferenceLanguage(question, ['IS-200'], FIRST_OTHER)).toBe(HAN);
    expect(rewriteReferenceLanguage(question, [], FIRST_OTHER)).toBe(FIRST_OTHER);
  });

  it('removes every occurrence, longest token first, after NFC normalization', () => {
    expect(rewriteReferenceLanguage('IS-200 和 IS-200 的保修期', ['IS-200'], FIRST_OTHER)).toBe(HAN);
    expect(rewriteReferenceLanguage('组件 AB-1 the', ['AB-1', 'AB-1 the'], FIRST_OTHER)).toBe(HAN);
    expect(rewriteReferenceLanguage('Café the 组件', ['Café the'], FIRST_OTHER)).toBe(HAN);
    expect(rewriteReferenceLanguage('Café the 组件', ['Café the'], FIRST_OTHER)).toBe(HAN);
  });

  it('script evidence counts only for an enabled language when the enabled languages are given (06-57 review WR-01)', () => {
    const item = goldenItem('zh-scoped-compound-004');
    const tokens = scanProtected(item.question).tokens;
    expect(rewriteReferenceLanguage(item.question, tokens, FIRST_OTHER, [FIRST_OTHER])).toBe(FIRST_OTHER);
    expect(rewriteReferenceLanguage(item.question, tokens, FIRST_OTHER, OTHER_SCRIPT)).toBe(FIRST_OTHER);
    expect(rewriteReferenceLanguage(item.question, tokens, FIRST_OTHER, [HAN, ...OTHER_SCRIPT])).toBe(HAN);
    expect(rewriteReferenceLanguage(item.question, tokens, FIRST_OTHER)).toBe(HAN);
    expect(rewriteReferenceLanguage('prezzo X-200 for 2024', ['X-200'], SECOND_OTHER, [SECOND_OTHER])).toBe(SECOND_OTHER);
  });

  it('a text with no Han-script letter gives the request language whatever stopwords it holds (CR-01 input)', () => {
    expect(rewriteReferenceLanguage('prezzo X-200 for 2024', ['X-200'], SECOND_OTHER)).toBe(SECOND_OTHER);
    expect(rewriteReferenceLanguage('the price of the unit and the size', [], SECOND_OTHER)).toBe(SECOND_OTHER);
    expect(rewriteReferenceLanguage('il prezzo della unità', [], FIRST_OTHER)).toBe(FIRST_OTHER);
  });
});

describe('isOtherLanguage (one test for the guard, the prompt wiring and the stats tool)', () => {
  const ENGLISH_DRIFT = 'What are the features of the second component?';

  it('confident, at or above the threshold and another language than the reference is true', () => {
    expect(isOtherLanguage(ENGLISH_DRIFT, HAN, THRESHOLD)).toBe(true);
    expect(isOtherLanguage(ENGLISH_DRIFT, FIRST_OTHER, THRESHOLD)).toBe(false);
    expect(isOtherLanguage('组件甲有哪些特点？', HAN, THRESHOLD)).toBe(false);
  });

  it('no evidence, a tie or a lower confidence is false', () => {
    expect(isOtherLanguage('QX-1 QX-2', HAN, THRESHOLD)).toBe(false);
    expect(isOtherLanguage('il modulo the module', HAN, THRESHOLD)).toBe(false);
    expect(isOtherLanguage('battery life of unit', HAN, THRESHOLD)).toBe(false);
  });

  it('exactly the threshold is true and just above it is false', () => {
    expect(isOtherLanguage('What is the size of the module?', HAN, 0.8)).toBe(true);
    expect(isOtherLanguage('What is the size of the module?', HAN, 0.81)).toBe(false);
  });

  it('an item equal to the input after NFC, trim, whitespace collapse and case folding is never judged', () => {
    const input = 'what is the size of the module?';
    expect(isOtherLanguage('  What is the   SIZE of the module? ', SECOND_OTHER, THRESHOLD, input)).toBe(false);
    expect(isOtherLanguage('What is the size of the module and the frame?', SECOND_OTHER, THRESHOLD, input)).toBe(true);
    expect(normalizeForCompare(' Café  ABC ')).toBe(normalizeForCompare('café abc'));
  });

  it('an item in the language the detector reads in the input is judged like any other item', () => {
    const input = 'What are the rules of the alpha zone and of the beta zone?';
    expect(isOtherLanguage('What are the rules of the alpha zone?', SECOND_OTHER, THRESHOLD, input)).toBe(true);
  });

  it('the mixed-script case of plan 06-49: true against the resolver language, false against the reference', () => {
    const item = goldenItem('zh-scoped-compound-004');
    const part = '请问 Zone Arden 的 Unit Heron 每隔多少天更换一次信号灯电池？';
    const reference = rewriteReferenceLanguage(item.question, scanProtected(item.question).tokens, FIRST_OTHER);
    expect(isOtherLanguage(part, FIRST_OTHER, THRESHOLD, item.question)).toBe(true);
    expect(isOtherLanguage(part, reference, THRESHOLD, item.question)).toBe(false);
  });
});
