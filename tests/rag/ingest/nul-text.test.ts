import { describe, expect, test } from 'vitest';
import { countNul, stripNul, stripNulDeep } from '@/lib/rag/ingest/nul-text';

const NUL = String.fromCharCode(0);

describe('nul-text', () => {
  test('stripNul removes every U+0000 and keeps the rest', () => {
    expect(stripNul(`alpha${NUL.repeat(5)}beta${NUL}`)).toBe('alphabeta');
    expect(stripNul('plain')).toBe('plain');
    expect(countNul(`a${NUL}b${NUL}${NUL}`)).toBe(3);
    expect(countNul('none')).toBe(0);
  });

  test('stripNulDeep cleans strings and keys at any depth and returns the same object when nothing changes', () => {
    const clean = { a: ['x', { b: 1, c: null }], d: true };
    expect(stripNulDeep(clean)).toBe(clean);
    const dirty = { [`k${NUL}`]: [`v${NUL}`, { n: 2, s: `${NUL}s` }], e: [0.5, 1] };
    expect(stripNulDeep(dirty)).toEqual({ k: ['v', { n: 2, s: 's' }], e: [0.5, 1] });
    expect(JSON.stringify(stripNulDeep(dirty))).not.toContain('\\u0000');
  });
});
