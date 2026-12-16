import { afterEach, describe, expect, test } from 'vitest';
import committed from '../../../config/rag/reference-keys.json';
import {
  groupNamesOf,
  normalizeDocumentKey,
  normalizeMarker,
  parseKeyTemplate,
  renderReferenceKey,
  unitPathElement,
} from '@/lib/rag/references/rules';
import {
  ReferenceKeysConfigError,
  parseReferenceKeysParams,
  referenceKeysParams,
  referenceKeysParamsVersion,
  setReferenceKeysParamsForTests,
} from '@/lib/rag/references/params';

afterEach(() => setReferenceKeysParamsForTests(null));

describe('normalizeMarker', () => {
  test('folds spelling variants of one marker and keeps distinct units apart', () => {
    for (const value of ['12 bis', '12-bis', '12_bis', '12BIS']) expect(normalizeMarker(value)).toBe('12bis');
    const three = [normalizeMarker('1.2'), normalizeMarker('12'), normalizeMarker('1-2')];
    expect(three).toEqual(['1.2', '12', '1-2']);
    expect(new Set(three).size).toBe(3);
    expect(normalizeMarker('1 - 2')).toBe('1-2');
    expect(normalizeMarker('1–2')).toBe('1-2');
    expect(normalizeMarker('3.')).toBe('3');
    expect(normalizeMarker('.3')).toBe('3');
    expect(normalizeMarker('４')).toBe('4');
  });

  test('refuses empty, overlong, = and control characters', () => {
    expect(normalizeMarker('')).toBeNull();
    expect(normalizeMarker(' - ')).toBeNull();
    expect(normalizeMarker('a'.repeat(41))).toBeNull();
    expect(normalizeMarker('a'.repeat(40))).toBe('a'.repeat(40));
    expect(normalizeMarker('a=b')).toBeNull();
    expect(normalizeMarker('a\u0000b')).toBeNull();
  });
});

describe('normalizeDocumentKey', () => {
  test('folds case, NFKC and whitespace runs and trims', () => {
    expect(normalizeDocumentKey('  Zorvex\t　QL  ')).toBe('zorvex ql');
    expect(normalizeDocumentKey('ZORVEX  ql')).toBe('zorvex ql');
    expect(normalizeDocumentKey('Ｚorvex')).toBe('zorvex');
    for (const value of [' a ', 'b  c', 'D\n\nE']) {
      const key = normalizeDocumentKey(value);
      expect(key).toBe(key?.trim());
    }
  });

  test('refuses overlong keys and control characters', () => {
    expect(normalizeDocumentKey('a'.repeat(201))).toBeNull();
    expect(normalizeDocumentKey('a'.repeat(200))).toBe('a'.repeat(200));
    expect(normalizeDocumentKey('a\u0007b')).toBeNull();
    expect(normalizeDocumentKey('   ')).toBeNull();
  });
});

describe('parseKeyTemplate', () => {
  test('reads the levels in order', () => {
    expect(parseKeyTemplate('{doc}/{part}/{item}')).toEqual({ ok: true, levels: ['part', 'item'] });
  });

  test.each([
    ['{part}/{doc}', 'template_must_start_with_doc'],
    ['{doc}', 'template_level_count'],
    [`{doc}${Array.from({ length: 9 }, (_, i) => `/{l${i}}`).join('')}`, 'template_level_count'],
    ['{doc}/{part}/{part}', 'template_duplicate_level'],
    ['{doc}/{Part}', 'template_bad_placeholder'],
    ['{doc}/{doc}', 'template_bad_placeholder'],
    ['{doc}/part}', 'template_stray_brace'],
    [`{doc}/{part}${'x'.repeat(189)}`, 'template_too_long'],
  ])('%s is refused with %s', (template, code) => {
    expect(parseKeyTemplate(template)).toEqual({ ok: false, code });
  });

  test('eight levels and 200 characters are accepted', () => {
    expect(parseKeyTemplate(`{doc}${Array.from({ length: 8 }, (_, i) => `/{l${i}}`).join('')}`).ok).toBe(true);
    expect(parseKeyTemplate(`{doc}/{part}${'x'.repeat(188)}`).ok).toBe(true);
  });
});

describe('groupNamesOf', () => {
  test('finds named groups and ignores escapes, classes and lookbehinds', () => {
    expect(groupNamesOf('(?<doc>x)(?<part>[0-9]+)')).toEqual(['doc', 'part']);
    expect(groupNamesOf('\\(?<doc>x\\)')).toEqual([]);
    expect(groupNamesOf('[(?<doc>]')).toEqual([]);
    expect(groupNamesOf('(?<=a)(?<!b)x')).toEqual([]);
  });
});

describe('unit paths and display', () => {
  test('elements and rendering', () => {
    expect(unitPathElement('part', '3.2')).toBe('part=3.2');
    expect(unitPathElement('part', 'a=b')).toBeNull();
    expect(renderReferenceKey('{doc}/{part}/{item}', 'zv ql', ['part=3', 'item=2'])).toBe('zv ql/3/2');
    expect(renderReferenceKey('{doc}/{part}/{item}', 'zv ql', ['item=2'])).toBe('zv ql/2');
    expect(renderReferenceKey('{doc} p{part}', 'zv ql', [])).toBe('zv ql');
  });
});

describe('reference-keys.json', () => {
  test('the committed file parses and holds the registered numbers N9-1 to N9-5', () => {
    const params = referenceKeysParams();
    expect([params.refListWeight, params.refReserveSlots, params.expansionTopResults, params.expansionMaxUnits, params.expansionTokenBudget]).toEqual([
      2.0, 2, 3, 3, 800,
    ]);
    expect(Object.isFrozen(params)).toBe(true);
    expect(referenceKeysParamsVersion()).toMatch(/^[0-9a-f]{64}$/);
  });

  test.each([
    ['missing', (raw: Record<string, unknown>) => delete raw.build_deadline_ms, 'build_deadline_ms'],
    ['extra', (raw: Record<string, unknown>) => (raw.extra_number = 1), 'extra_number'],
    ['doc key', (raw: Record<string, unknown>) => (raw.max_doc_key_chars = 201), 'max_doc_key_chars'],
    ['path', (raw: Record<string, unknown>) => (raw.max_unit_path_elements = 9), 'max_unit_path_elements'],
    ['lookup', (raw: Record<string, unknown>) => (raw.lookup_rows_per_reference = 51), 'lookup_rows_per_reference'],
    ['weight', (raw: Record<string, unknown>) => (raw.ref_list_weight = 0), 'ref_list_weight'],
    ['integer', (raw: Record<string, unknown>) => (raw.ref_reserve_slots = 1.5), 'ref_reserve_slots'],
  ])('a %s problem throws naming the key', (_label, change, key) => {
    const raw: Record<string, unknown> = { ...committed };
    change(raw);
    expect(() => parseReferenceKeysParams(raw)).toThrow(ReferenceKeysConfigError);
    expect(() => parseReferenceKeysParams(raw)).toThrow(key);
    expect(() => parseReferenceKeysParams(raw)).toThrow('[RAG References] config/rag/reference-keys.json is invalid:');
  });

  test('the version follows the numbers', () => {
    const before = referenceKeysParamsVersion();
    setReferenceKeysParamsForTests({ ...committed, expansion_token_budget: 801 });
    expect(referenceKeysParams().expansionTokenBudget).toBe(801);
    expect(referenceKeysParamsVersion()).not.toBe(before);
    setReferenceKeysParamsForTests(null);
    expect(referenceKeysParamsVersion()).toBe(before);
  });
});
