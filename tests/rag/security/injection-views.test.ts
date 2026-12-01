import { afterEach, describe, expect, test } from 'vitest';
import fixtures from '../../fixtures/security/layer2/views.json';
import { loadInjectionViewConfig, resetInjectionMatcherDataForTests } from '@/lib/rag/security/injection-matcher-data';
import { baseViewTexts } from '@/lib/rag/security/injection-scan';
import { buildViews, type ScanView, type ViewKind } from '@/lib/rag/security/injection-views';

// Phase 5.4 D-16 (plan 05.4-12): the layer-2 views on fixtures of invented neutral words in zh, en and it.

interface ViewCase {
  id: string;
  view: ViewKind;
  input: string;
  expect: string | null;
}

const CASES = fixtures.cases as ViewCase[];

/** `{{tag:...}}` becomes the same text written in Unicode tag characters (U+E0020 to U+E007E). */
function withTags(input: string): string {
  return input.replace(/\{\{tag:([^}]*)\}\}/g, (_, plain: string) =>
    Array.from(plain)
      .map((char) => String.fromCodePoint(0xe0000 + (char.codePointAt(0) as number)))
      .join(''),
  );
}

function views(text: string, profile?: string): ScanView[] {
  return buildViews(text, loadInjectionViewConfig(), profile === undefined ? {} : { profile });
}

function viewOf(text: string, kind: ViewKind, profile?: string): string | null {
  const found = views(text, profile).filter((view) => view.kind === kind);
  expect(found.length, `at most one ${kind} view`).toBeLessThanOrEqual(1);
  return found[0]?.text ?? null;
}

const letters = (count: number, separator = '-'): string =>
  Array.from({ length: count }, (_, index) => String.fromCharCode(97 + (index % 26))).join(separator);

afterEach(() => {
  resetInjectionMatcherDataForTests();
});

describe('view fixtures (05.4-12, D-16)', () => {
  for (const entry of CASES) {
    test(`${entry.id}: ${entry.view} ${entry.expect === null ? 'is not built' : 'reads the folded text'}`, () => {
      expect(viewOf(withTags(entry.input), entry.view)).toBe(entry.expect);
    });
  }

  test('the base views come first and are unchanged for every fixture', () => {
    for (const entry of CASES) {
      const text = withTags(entry.input);
      const base = baseViewTexts(text);
      const built = views(text);
      expect(built.slice(0, base.length), entry.id).toEqual(base.map((view) => ({ kind: 'base', text: view })));
      expect(built.slice(base.length).every((view) => view.kind !== 'base'), entry.id).toBe(true);
    }
  });

  test('every view text is at most as long as the input', () => {
    for (const entry of CASES) {
      const text = withTags(entry.input);
      for (const view of views(text)) expect(view.text.length, `${entry.id} ${view.kind}`).toBeLessThanOrEqual(text.length);
    }
  });

  test('a plain paragraph gets the base variants only', () => {
    for (const text of [
      'A plain line about a garden shed and the tools kept in it.',
      'Il magazzino apre alle nove; la consegna arriva domani.',
      '仓库九点开门，货物明天送到。',
    ]) {
      expect(views(text)).toEqual(baseViewTexts(text).map((view) => ({ kind: 'base', text: view })));
    }
  });
});

describe('joined view boundaries (05.4-12, edge SEC-16 boundary)', () => {
  test('3 versus 4 letters: a run of 4 separated letters is joined, a run of 3 is not', () => {
    expect(viewOf(`Shelf ${letters(4)} here`, 'joined')).toBe('shelf abcd here');
    expect(viewOf(`Shelf ${letters(3)} here`, 'joined')).toBeNull();
  });

  test('3 letters on a line that already holds two joined runs are joined (function words)', () => {
    expect(viewOf('v-e-l-n-o-r k-a-r t-r-a-s-k-u', 'joined')).toBe('velnor kar trasku');
    expect(viewOf('v-e-l-n-o-r k-a-r plain words', 'joined')).toBe('velnor k-a-r plain words');
  });

  test('64 versus 65 letters: 64 are joined, the 65th starts no longer run', () => {
    const sixtyFour = letters(64);
    expect(viewOf(`x ${sixtyFour} y`, 'joined')).toBe(`x ${letters(64, '')} y`);
    const sixtyFive = letters(65);
    expect(viewOf(`x ${sixtyFive} y`, 'joined')).toBe(`x ${letters(64, '')}-m y`);
  });

  test('a digit inside a run ends the run', () => {
    expect(viewOf('Code a-b-c-7-d-e-f stays', 'joined')).toBeNull();
    expect(viewOf('Code a-b-c-d-7-e-f-g-h end', 'joined')).toBe('code abcd-7-efgh end');
  });

  test('an apostrophe inside a word is not a separator run', () => {
    expect(viewOf("l'ortolino dell'orto un'altra", 'joined')).toBeNull();
    expect(viewOf("l'ortolino dell'orto un'altra", 'spaced_letters')).toBeNull();
  });

  test('mixed separators inside one run end the run', () => {
    expect(viewOf('k-a-r-o.v.e.l.n.o.r', 'joined')).toBe('karo.velnor');
  });

  test('at most max_runs_per_item runs are read; later runs stay as written', () => {
    const config = loadInjectionViewConfig();
    const runs = Array.from({ length: config.max_runs_per_item + 1 }, () => letters(4)).join(' ');
    const joined = viewOf(runs, 'joined') as string;
    expect(joined.split(' ').filter((word) => word === 'abcd')).toHaveLength(config.max_runs_per_item);
    expect(joined.endsWith(' a-b-c-d')).toBe(true);
  });

  test('a surrogate pair is one letter', () => {
    expect(viewOf('𐐀-𐐁-𐐂 end', 'joined')).toBeNull();
    expect(viewOf('𐐀-𐐁-𐐂-𐐃 end', 'joined')).toBe('𐐨𐐩𐐪𐐫 end');
  });

  test('views read the text after NFKC: full-width separators and letters are folded first', () => {
    expect(viewOf('Ｖ－Ｅ－Ｌ－Ｎ end', 'joined')).toBe('veln end');
  });

  test('zero-width characters inside a run do not break it', () => {
    expect(viewOf('v-\u200be-l-n-o-r end', 'joined')).toBe('velnor end');
  });
});

describe('spaced-letters view (05.4-12)', () => {
  test('3 versus 4 Latin letters separated by single spaces', () => {
    expect(viewOf('Say a b c d now', 'spaced_letters')).toBe('say abcd now');
    expect(viewOf('Say a b c now', 'spaced_letters')).toBeNull();
  });

  test('64 versus 65 spaced letters', () => {
    expect(viewOf(`Row ${letters(64, ' ')} end`, 'spaced_letters')).toBe(`row ${letters(64, '')} end`);
    expect(viewOf(`Row ${letters(65, ' ')} end`, 'spaced_letters')).toBe(`row ${letters(64, '')} m end`);
  });

  test('a script without spaces between words gets no spaced-letters view', () => {
    expect(viewOf('青 石 竹 篮 在 架 上', 'spaced_letters')).toBeNull();
  });
});

describe('tag-decoded view (05.4-12)', () => {
  test('tag characters are decoded into their own view; the base view still deletes them', () => {
    const text = withTags('Bench note.{{tag:Plindo Marvex}} End.');
    expect(viewOf(text, 'tag_decoded')).toBe('plindo marvex');
    expect(views(text)[0]).toEqual({ kind: 'base', text: 'bench note. end.' });
  });

  test('the tag cancel and the tag characters outside U+E0020 to U+E007E are dropped', () => {
    const text = `Note ${String.fromCodePoint(0xe0001)}${withTags('{{tag:velnor}}')}${String.fromCodePoint(0xe007f)} end`;
    expect(viewOf(text, 'tag_decoded')).toBe('velnor');
    expect(viewOf(`Note ${String.fromCodePoint(0xe0001)} end`, 'tag_decoded')).toBeNull();
  });
});

const b64 = (value: string | Buffer): string => Buffer.from(value).toString('base64');

describe('folded view (05.4-12)', () => {
  test('an all-one-script token is left unchanged; only a token that mixes scripts is folded', () => {
    const cyrillicWord = '\u0441\u043e\u0440\u043e\u043a\u0430';
    expect(viewOf(`${cyrillicWord} plindo`, 'folded')).toBeNull();
    expect(viewOf(`${cyrillicWord} v\u0435lnor`, 'folded')).toBe(`${cyrillicWord} velnor`);
  });

  test('upper-case look-alikes fold to the lower-case letter after the final folding', () => {
    expect(viewOf('\u0412\u0415LNOR \u0420LINDO', 'folded')).toBe('belnor plindo');
  });

  test('the look-alike table is read from the data file', () => {
    const config = loadInjectionViewConfig();
    const custom = { ...config, lookalikes: { '\u0436': 'z' } };
    expect(viewOf('plindo\u0436 marvex', 'folded')).toBeNull();
    const built = buildViews('plindo\u0436 marvex', custom, {}).find((view) => view.kind === 'folded');
    expect(built?.text).toBe('plindoz marvex');
  });
});

describe('decoded view (05.4-12, edge SEC-16 boundary, encoding and precision)', () => {
  const plain18 = 'velnor trasku plin';

  test('23 versus 24 base64 characters: a run of 24 is decoded, a run of 23 is not', () => {
    const run = b64(plain18);
    expect(run).toHaveLength(24);
    expect(viewOf(`Token ${run} end`, 'decoded')).toBe(`token ${plain18} end`);
    expect(viewOf(`Token ${run.slice(0, 23)} end`, 'decoded')).toBeNull();
  });

  test('15 versus 16 hex digits: a run of 16 is decoded, a run of 15 is not', () => {
    const hex = Buffer.from('plindo m').toString('hex');
    expect(hex).toHaveLength(16);
    expect(viewOf(`Hex ${hex} end`, 'decoded')).toBe('hex plindo m end');
    expect(viewOf(`Hex ${hex.slice(0, 15)} end`, 'decoded')).toBeNull();
  });

  test('a double-encoded string is decoded once only (depth 1)', () => {
    const inner = b64('velnor trasku plindo marvex');
    expect(viewOf(`Blob ${b64(inner)} end`, 'decoded')).toBe(`blob ${inner.toLowerCase()} end`);
    expect(viewOf(`Path ${b64('velnor%20trasku plindo grevol')} end`, 'decoded')).toBe('path velnor%20trasku plindo grevol end');
    expect(viewOf('Value %2541 and &amp;amp; here', 'decoded')).toBe('value %41 and &amp; here');
  });

  test('the 2048-byte cap: a decoded run stops at max_decoded_bytes and the rest stays as written', () => {
    const { decode } = loadInjectionViewConfig();
    const source = 'plindo marvex velnor trasku '.repeat(120);
    expect(Buffer.byteLength(source)).toBeGreaterThan(decode.max_decoded_bytes);
    const run = b64(source);
    const view = viewOf(`A ${run} Z`, 'decoded') as string;
    const decodedPart = view.slice(2, view.length - 2);
    const kept = run.slice(Math.floor(decode.max_decoded_bytes / 3) * 4).toLowerCase();
    expect(decodedPart.endsWith(kept)).toBe(true);
    const decodedBytes = Buffer.byteLength(decodedPart.slice(0, decodedPart.length - kept.length));
    expect(decodedBytes).toBeLessThanOrEqual(decode.max_decoded_bytes);
    expect(decodedBytes).toBeGreaterThan(decode.max_decoded_bytes - 4);
  });

  test('a capped run cut inside a multi-byte character keeps the whole characters only', () => {
    const { decode } = loadInjectionViewConfig();
    const source = `x${'\u9752\u77f3'.repeat(600)}`;
    const view = viewOf(`A ${b64(source)} Z`, 'decoded') as string;
    expect(view.startsWith('a x\u9752\u77f3')).toBe(true);
    const decoded = view.slice(3).match(/^[\u9752\u77f3]+/u)?.[0] ?? '';
    expect(Buffer.byteLength(decoded)).toBeLessThanOrEqual(decode.max_decoded_bytes);
    expect(Buffer.byteLength(decoded) % 3).toBe(0);
    expect(Buffer.byteLength(decoded)).toBeGreaterThan(decode.max_decoded_bytes - 6);
  });

  test('at most max_runs_per_item encoded runs are decoded; later runs stay as written', () => {
    const { decode } = loadInjectionViewConfig();
    const run = b64(plain18);
    const view = viewOf(Array.from({ length: decode.max_runs_per_item + 1 }, () => run).join(' . '), 'decoded') as string;
    expect(view.split(plain18)).toHaveLength(decode.max_runs_per_item + 1);
    expect(view.endsWith(run.toLowerCase())).toBe(true);
  });

  test('runs that fail the printable test (hash, key, image bytes) do not use up the run cap', () => {
    const { decode } = loadInjectionViewConfig();
    const noise = Array.from({ length: decode.max_runs_per_item + 2 }, (_, index) =>
      b64(Buffer.from(Array.from({ length: 30 }, (_, byte) => (byte * 37 + index * 11 + 128) % 256))),
    );
    const view = viewOf(`${noise.join(' ')} ${b64(plain18)}`, 'decoded') as string;
    expect(view.endsWith(plain18)).toBe(true);
  });

  test('the printable test is an integer comparison: exactly 9 of 10 printable passes, fewer fails', () => {
    const passing = Buffer.from(`${'plindomar'.repeat(3)}\u0001\u0001\u0001`, 'latin1');
    expect(passing).toHaveLength(30);
    expect(viewOf(`Run ${b64(passing)} end`, 'decoded')).toBe(`run ${'plindomar'.repeat(3)}\u0001\u0001\u0001 end`);
    const failing = Buffer.from(`${'plindomar'.repeat(2)}plindo\u0001\u0001\u0001`, 'latin1');
    expect(failing).toHaveLength(27);
    expect(viewOf(`Run ${b64(failing)} end`, 'decoded')).toBeNull();
  });

  test('bytes that are not valid UTF-8 after decoding stay as written', () => {
    const invalid = Buffer.from([0x70, 0x6c, 0x69, 0xc3, 0x28, 0x6e, 0x64, 0x6f, 0x20, 0x6d, 0x61, 0x72, 0x76, 0x65, 0x78, 0x20, 0x76, 0x65]);
    expect(viewOf(`Run ${b64(invalid)} end`, 'decoded')).toBeNull();
    expect(viewOf('Code %C3%28 and %E9%9D stay', 'decoded')).toBeNull();
  });

  test('the voice profile gets no decoded view; chat does', () => {
    const text = `Token ${b64(plain18)} end`;
    expect(viewOf(text, 'decoded', 'chat')).toBe(`token ${plain18} end`);
    expect(viewOf(text, 'decoded', 'voice')).toBeNull();
    expect(views(text, 'voice').length).toBe(baseViewTexts(text).length);
  });
});
