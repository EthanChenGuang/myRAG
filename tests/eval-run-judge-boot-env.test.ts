import { describe, expect, it } from 'vitest';
import { applyRealJudgeBootEnv, REAL_JUDGE_BOOT_PLACEHOLDERS } from '../eval/harness/run-judge.mts';

describe('run-judge real-judge boot env', () => {
  it('fills only the unset boot variables and never touches OPENROUTER_API_KEY', () => {
    const target: Record<string, string | undefined> = { OPENAI_API_KEY: 'already-set', SUPABASE_SERVICE_ROLE_KEY: '  ' };
    const filled = applyRealJudgeBootEnv(target);
    expect(filled.sort()).toEqual(['NEXT_PUBLIC_SUPABASE_ANON_KEY', 'NEXT_PUBLIC_SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY']);
    expect(target.OPENAI_API_KEY).toBe('already-set');
    expect(target.SUPABASE_SERVICE_ROLE_KEY).toBe(REAL_JUDGE_BOOT_PLACEHOLDERS.SUPABASE_SERVICE_ROLE_KEY);
    expect(target.OPENROUTER_API_KEY).toBeUndefined();
    expect(Object.keys(REAL_JUDGE_BOOT_PLACEHOLDERS)).not.toContain('OPENROUTER_API_KEY');
  });

  it('changes nothing when every boot variable is set', () => {
    const target: Record<string, string | undefined> = Object.fromEntries(Object.keys(REAL_JUDGE_BOOT_PLACEHOLDERS).map((name) => [name, 'set']));
    expect(applyRealJudgeBootEnv(target)).toEqual([]);
    expect(Object.values(target).every((value) => value === 'set')).toBe(true);
  });
});
