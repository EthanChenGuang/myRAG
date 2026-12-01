import { describe, expect, test } from 'vitest';

describe('vitest timezone', () => {
  test('runs in UTC whatever the machine timezone, so date-formatted baselines are stable', () => {
    expect(process.env.TZ).toBe('UTC');
    expect(Intl.DateTimeFormat().resolvedOptions().timeZone).toBe('UTC');
    expect(new Date('2025-03-01T12:00:00Z').getTimezoneOffset()).toBe(0);
    expect(new Date('2025-03-01T23:30:00Z').toLocaleDateString('en-US')).toBe('3/1/2025');
  });
});
