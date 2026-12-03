import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { EVAL_CLOCK_PATH, loadFixtureEvalNow, resolveEvalNow } from '../eval/harness/eval-clock.mts';
import { resetEvalClock, setEvalClock } from '@/lib/rag/eval-clock';

describe('eval/config/eval-clock.json: the pinned now of fixture runs', () => {
  it('pins the recording date of the committed fixture baselines (741802d0) and is a valid eval clock', () => {
    const now = loadFixtureEvalNow();
    expect(now).toBe('2026-11-28T12:00:00Z');
    expect(() => setEvalClock(now)).not.toThrow();
    resetEvalClock();
  });

  it('--eval-now overrides the committed clock; "off" keeps the wall clock', () => {
    expect(resolveEvalNow(undefined)).toBe(loadFixtureEvalNow(EVAL_CLOCK_PATH));
    expect(resolveEvalNow('2027-01-04T09:30:00Z')).toBe('2027-01-04T09:30:00Z');
    expect(resolveEvalNow('off')).toBeNull();
  });

  it('refuses a clock file without fixture_now', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'eval-clock-'));
    const file = path.join(dir, 'eval-clock.json');
    fs.writeFileSync(file, JSON.stringify({ basis: 'synthetic' }));
    expect(() => loadFixtureEvalNow(file)).toThrow(/fixture_now/);
    fs.rmSync(dir, { recursive: true, force: true });
  });
});
