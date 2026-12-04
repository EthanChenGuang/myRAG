import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { ReleaseCarryForwardConfigSchema, ReleaseGateResultSchema } from '@/lib/rag-eval/contracts.generated';

const ROOT = path.resolve(__dirname, '..');
const RULE_FILE = path.join(ROOT, 'eval', 'config', 'release-carry-forward.json');
const fixture = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests', 'fixtures', 'contracts', 'samples.json'), 'utf8')) as {
  variants: Record<string, { model: string; value: Record<string, unknown> }>;
};

describe('release carry-forward contract (Phase 5.3 D-72 to D-79)', () => {
  const raw = fs.readFileSync(RULE_FILE, 'utf8');
  const parsed = JSON.parse(raw) as Record<string, any>;

  it('the committed rule file parses through ReleaseCarryForwardConfigSchema', () => {
    const result = ReleaseCarryForwardConfigSchema.safeParse(parsed);
    expect(result.success).toBe(true);
  });

  it('ships with carry-forward off', () => {
    expect(parsed.max_age_days).toBeNull();
    expect(parsed.provenance.source).toBe('defaults');
  });

  it('lists exactly the five non-affecting patterns', () => {
    const patterns = (parsed.non_affecting as { pattern: string }[]).map((entry) => entry.pattern).sort();
    expect(patterns).toEqual(['*.md', '.claude/**', '.cursor/**', '.planning/**', 'docs/**']);
  });

  it('is in the stable form', () => {
    const sortKeys = (value: unknown): unknown => {
      if (Array.isArray(value)) return value.map(sortKeys);
      if (value && typeof value === 'object') {
        return Object.fromEntries(
          Object.keys(value as Record<string, unknown>)
            .sort()
            .map((key) => [key, sortKeys((value as Record<string, unknown>)[key])]),
        );
      }
      return value;
    };
    expect(`${JSON.stringify(sortKeys(parsed), null, 2)}\n`).toBe(raw);
  });

  it('the carried and fingerprinted samples parse through ReleaseGateResultSchema', () => {
    for (const name of ['ReleaseGateResult:carried', 'ReleaseGateResult:fingerprinted']) {
      const variant = fixture.variants[name];
      expect(variant?.model).toBe('ReleaseGateResult');
      expect(ReleaseGateResultSchema.safeParse(variant.value).success).toBe(true);
    }
  });

  it('a pattern outside the grammar is refused by the generated schema', () => {
    for (const pattern of ['**/*.md', 'docs/*.md', '/abs', 'a/', '*']) {
      const bad = { ...parsed, non_affecting: [{ pattern, reason: 'a reason long enough' }] };
      expect(ReleaseCarryForwardConfigSchema.safeParse(bad).success).toBe(false);
    }
  });
});
