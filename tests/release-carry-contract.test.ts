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

  it('carries the owner decision on N (H-20: 7)', () => {
    expect(parsed.max_age_days).toBe(7);
    expect(parsed.provenance.source).toBe('owner_decision');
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

describe('carried results built by release-carry.mjs parse through the generated Zod (plan 05.3-65)', () => {
  const SHA = 'f'.repeat(40);
  const anchorParts = [
    { part: 'nightly_absolute', result: 'passed', reason: null },
    { part: 'judge_floors', result: 'passed', reason: null },
    { part: 'ship_check', result: 'not_applicable', reason: 'population_legacy' },
    { part: 'pr_smoke', result: 'passed', reason: null },
  ];
  const decision = {
    decision: 'carried',
    reason: null,
    maxAgeDays: 7,
    differingPaths: 2,
    affectingPaths: [],
    ruleSha256: 'b'.repeat(64),
    candidate: null,
    anchor: { sha: 'e'.repeat(40), runId: 100, createdAt: '2026-11-30T10:00:00Z', resultSha256: 'a'.repeat(64), parts: anchorParts },
  };
  const smokes = [
    { part: 'pr_smoke', result: 'passed', reason: null },
    { part: 'pr_smoke', result: 'failed', reason: 'pr_smoke_failed' },
    { part: 'pr_smoke', result: 'skipped', reason: 'pr_smoke_not_completed' },
  ];

  it.each(smokes)('pr_smoke $result', async (prSmoke) => {
    const { buildCarriedResult } = await import('../scripts/ci/release-carry.mjs');
    const result = buildCarriedResult({
      targetSha: SHA,
      decision,
      prSmoke,
      requiredParts: ['nightly_absolute', 'judge_floors', 'ship_check', 'pr_smoke'],
      nowMs: Date.parse('2026-12-02T10:00:00Z'),
    });
    expect(ReleaseGateResultSchema.safeParse(result).success).toBe(true);
    expect(Object.keys(result).sort()).toEqual(Object.keys(fixture.variants['ReleaseGateResult:carried'].value).sort());
  });
});
