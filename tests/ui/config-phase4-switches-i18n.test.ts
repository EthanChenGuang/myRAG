import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const html = fs.readFileSync('scripts/config-ui/index.html', 'utf8');
const SCRIPT_PATH = 'scripts/config-ui/rag-panels/retrieval-tuning-switches.js';
const LOCALES = ['en', 'zh', 'it'] as const;
// Plan 04.4-24 adds this select with these data-rag-i18n keys; the table carries them before the markup does.
const PENDING_KEYS = ['RAG_RERANK_LOCAL_IDF.label', 'RAG_RERANK_LOCAL_IDF.help'];

type Labels = Record<string, Record<string, string>>;
const require = createRequire(import.meta.url);
const mod = require(path.resolve(SCRIPT_PATH)) as {
  RETRIEVAL_TUNING_PHASE4_LABELS: Labels;
  bindRetrievalTuningSwitches: (_doc: unknown, _win: unknown) => void;
};
const labels = mod.RETRIEVAL_TUNING_PHASE4_LABELS;

function phase4Box(): string {
  const start = html.indexOf('id="rag-phase4-switches"');
  expect(start, 'the Phase 4 box has its id').toBeGreaterThan(-1);
  const end = html.indexOf('id="rag-tuning-switches"', start);
  expect(end).toBeGreaterThan(start);
  return html.slice(start, end);
}

function boxKeys(): string[] {
  return [...phase4Box().matchAll(/data-rag-i18n="([^"]+)"/g)].map((m) => m[1]!);
}

function inner(key: string): string {
  const m = new RegExp(`<(\\w+)\\b[^>]*\\bdata-rag-i18n="${key.replace('.', '\\.')}"[^>]*>([\\s\\S]*?)</\\1>`).exec(phase4Box());
  expect(m, key).toBeTruthy();
  return m![2]!;
}

/** Visible text and code tokens of the static markup. */
function markupText(markup: string): { text: string; codes: string[]; brands: string[] } {
  const codes = [...markup.matchAll(/<code\b[^>]*>([^<]*)<\/code>/g)].map((m) => m[1]!);
  const brands = [...markup.matchAll(/<span translate="no">([^<]*)<\/span>/g)].map((m) => m[1]!);
  const text = markup
    .replace(/<[^>]+>/g, '')
    .replace(/&#8217;/g, '’')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
  return { text, codes, brands };
}

function tableText(value: string): { text: string; codes: string[]; brands: string[] } {
  return {
    text: value.replace(/`|\[\[|\]\]/g, ''),
    codes: [...value.matchAll(/`([^`]+)`/g)].map((m) => m[1]!),
    brands: [...value.matchAll(/\[\[([^\]]+)\]\]/g)].map((m) => m[1]!),
  };
}

describe('Phase 4 retrieval switch box i18n (quick 261128-qka)', () => {
  it('every visible label and help text in the box carries a data-rag-i18n key, each once', () => {
    const keys = boxKeys();
    expect(new Set(keys).size).toBe(keys.length);
    const stripped = phase4Box()
      .replace(/<(\w+)\b[^>]*\bdata-rag-i18n="[^"]*"[^>]*>[\s\S]*?<\/\1>/g, '')
      .replace(/<option\b[^>]*>[\s\S]*?<\/option>/g, '')
      .replace(/<span translate="no">[^<]*<\/span>/g, '')
      .replace(/<button\b[^>]*>[\s\S]*?<\/button>/g, '')
      .replace(/^[^>]*>/, '')
      .replace(/<[^>]*$/, '')
      .replace(/<[^>]+>/g, ' ');
    expect(stripped.replace(/[\s()]+/g, '')).toBe('');
  });

  it('every key in the box has en, zh and it text, and the tables hold no other key than the pending 04.4-24 ones', () => {
    const keys = boxKeys();
    for (const key of keys) for (const locale of LOCALES) expect(labels[locale]?.[key], `${locale} ${key}`).toBeTruthy();
    for (const key of PENDING_KEYS) for (const locale of LOCALES) expect(labels[locale]?.[key], `${locale} ${key}`).toBeTruthy();
    const expected = [...new Set([...keys, ...PENDING_KEYS])].sort();
    for (const locale of LOCALES) expect(Object.keys(labels[locale]!).sort(), locale).toEqual(expected);
  });

  it('the en table repeats the static markup, code tokens included', () => {
    for (const key of boxKeys()) expect(tableText(labels.en![key]!), key).toEqual(markupText(inner(key)));
  });

  it('zh and it keep every code token and translate="no" brand name of en, in the same order', () => {
    for (const key of Object.keys(labels.en!)) {
      const { codes, brands } = tableText(labels.en![key]!);
      for (const locale of ['zh', 'it']) {
        const t = tableText(labels[locale]![key]!);
        expect(t.codes, `${locale} ${key}`).toEqual(codes);
        expect(t.brands, `${locale} ${key}`).toEqual(brands);
      }
    }
  });
});

interface FakeNode {
  tag: string;
  attrs: Map<string, string>;
  children: (FakeNode | { text: string })[];
  className?: string;
  textContent: string;
  getAttribute(_name: string): string | null;
  setAttribute(_name: string, _value: string): void;
  replaceChildren(..._nodes: (FakeNode | { text: string })[]): void;
}

function node(tag: string, attrs: Record<string, string> = {}, text = ''): FakeNode {
  const n: FakeNode = {
    tag,
    attrs: new Map(Object.entries(attrs)),
    children: text ? [{ text }] : [],
    get textContent() {
      return n.children.map((c) => ('text' in c ? c.text : c.textContent)).join('');
    },
    set textContent(value: string) {
      n.children = [{ text: value }];
    },
    getAttribute: (name) => n.attrs.get(name) ?? null,
    setAttribute: (name, value) => void n.attrs.set(name, value),
    replaceChildren: (...nodes) => {
      n.children = nodes;
    },
  };
  return n;
}

function loadBox(locale: string, extraKeys: string[] = []) {
  const keys = [...boxKeys(), ...extraKeys];
  const nodes = keys.map((key) => node('span', { 'data-rag-i18n': key }, 'static'));
  const box = node('div', { id: 'rag-phase4-switches' });
  const doc = {
    getElementById: (id: string) => (id === 'rag-phase4-switches' ? Object.assign(box, { querySelectorAll: () => nodes }) : null),
    createElement: (tag: string) => node(tag),
    createTextNode: (text: string) => ({ text }),
  };
  mod.bindRetrievalTuningSwitches(doc, { navigator: { language: locale } });
  return { box, byKey: (key: string) => nodes[keys.indexOf(key)]! };
}

describe('retrieval-tuning-switches.js localizes the Phase 4 box', () => {
  it('English keeps the static markup', () => {
    const { box, byKey } = loadBox('en-US');
    expect(byKey('RAG_RERANKER.label').textContent).toBe('static');
    expect(box.getAttribute('lang')).toBeNull();
  });

  it('zh and it replace every node, mark the box language and keep code tokens untranslated', () => {
    for (const [locale, lang] of [
      ['zh-CN', 'zh-Hans'],
      ['it-IT', 'it'],
    ] as const) {
      const table = labels[locale.slice(0, 2)]!;
      const { box, byKey } = loadBox(locale);
      expect(box.getAttribute('lang')).toBe(lang);
      for (const key of boxKeys()) expect(byKey(key).textContent, `${locale} ${key}`).toBe(tableText(table[key]!).text);
      const brand = byKey('RAG_RERANKER.help').children.find((c): c is FakeNode => 'tag' in c && c.tag === 'span')!;
      expect([brand.textContent, brand.getAttribute('translate')]).toEqual(['Cohere', 'no']);
      const help = byKey('RAG_RERANK_LOCAL_STATS.help');
      const codes = help.children.filter((c): c is FakeNode => 'tag' in c);
      expect(codes.map((c) => c.textContent)).toEqual(['pool', 'tenant', 'npm run rag:lexstats -- enable', 'RAG_PIPELINE=v2']);
      for (const code of codes) expect(code.getAttribute('translate')).toBe('no');
    }
  });

  it('the pending 04.4-24 keys are harmless without their select and localize once its markup is present', () => {
    expect(() => loadBox('zh-CN')).not.toThrow();
    const missing = PENDING_KEYS.filter((key) => !boxKeys().includes(key));
    const { byKey } = loadBox('zh-CN', missing);
    expect(byKey('RAG_RERANK_LOCAL_IDF.label').textContent).toBe(labels.zh!['RAG_RERANK_LOCAL_IDF.label']);
  });
});
