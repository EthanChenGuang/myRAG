import { describe, expect, it } from 'vitest';
import { createStreamCommitScheduler } from '@/lib/chat/stream-commit-scheduler';

function fakeClock() {
  let time = 0;
  const timers = new Map<number, { at: number; callback: () => void }>();
  let nextId = 1;
  return {
    now: () => time,
    setTimer: (callback: () => void, ms: number) => {
      const id = nextId++;
      timers.set(id, { at: time + ms, callback });
      return id;
    },
    clearTimer: (handle: unknown) => {
      timers.delete(handle as number);
    },
    advance(ms: number) {
      time += ms;
      for (const [id, timer] of [...timers]) {
        if (timer.at <= time) {
          timers.delete(id);
          timer.callback();
        }
      }
    },
    pending: () => timers.size,
  };
}

describe('createStreamCommitScheduler', () => {
  it('commits the first token at once', () => {
    const clock = fakeClock();
    let commits = 0;
    const scheduler = createStreamCommitScheduler(() => (commits += 1), { ...clock, intervalMs: 50 });
    scheduler.request();
    expect(commits).toBe(1);
  });

  it('coalesces a burst of tokens into one commit per interval and never drops the last one', () => {
    const clock = fakeClock();
    let commits = 0;
    const scheduler = createStreamCommitScheduler(() => (commits += 1), { ...clock, intervalMs: 50 });
    scheduler.request();
    for (let i = 0; i < 30; i += 1) scheduler.request();
    expect(commits).toBe(1);
    clock.advance(50);
    expect(commits).toBe(2);
    clock.advance(500);
    expect(commits).toBe(2);
  });

  it('keeps committing while tokens keep coming, about once per interval', () => {
    const clock = fakeClock();
    let commits = 0;
    const scheduler = createStreamCommitScheduler(() => (commits += 1), { ...clock, intervalMs: 50 });
    for (let i = 0; i < 100; i += 1) {
      scheduler.request();
      clock.advance(10);
    }
    expect(commits).toBeGreaterThanOrEqual(19);
    expect(commits).toBeLessThanOrEqual(21);
  });

  it('flush commits a pending request now and leaves no timer behind', () => {
    const clock = fakeClock();
    let commits = 0;
    const scheduler = createStreamCommitScheduler(() => (commits += 1), { ...clock, intervalMs: 50 });
    scheduler.request();
    scheduler.request();
    expect(clock.pending()).toBe(1);
    scheduler.flush();
    expect(commits).toBe(2);
    expect(clock.pending()).toBe(0);
    clock.advance(100);
    expect(commits).toBe(2);
  });

  it('flush without a pending request commits nothing', () => {
    const clock = fakeClock();
    let commits = 0;
    const scheduler = createStreamCommitScheduler(() => (commits += 1), { ...clock, intervalMs: 50 });
    scheduler.request();
    scheduler.flush();
    expect(commits).toBe(1);
  });

  it('cancel drops a pending request', () => {
    const clock = fakeClock();
    let commits = 0;
    const scheduler = createStreamCommitScheduler(() => (commits += 1), { ...clock, intervalMs: 50 });
    scheduler.request();
    scheduler.request();
    scheduler.cancel();
    clock.advance(100);
    scheduler.flush();
    expect(commits).toBe(1);
  });
});
