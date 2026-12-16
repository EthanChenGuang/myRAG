import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  GROUP_DEADLINE_CAP_MS,
  groupDeadlineMs,
  groupDeadlineSignal,
  KB_SHARES_TIMEOUT_CAP_MS,
  kbSharesTimeoutMs,
  QUERY_BUDGET_MS,
  transformAbortReason,
  transformSignal,
} from '@/lib/rag/query/deadline';

describe('groupDeadlineMs (A-7)', () => {
  it('is min(2000, budget - cache timeout - elapsed since the gate start) for chat (A-12)', () => {
    expect(QUERY_BUDGET_MS.chat).toBe(2400);
    expect(groupDeadlineMs({ profile: 'chat', elapsedMs: 600, cacheTimeoutMs: 150 })).toBe(1650);
    expect(groupDeadlineMs({ profile: 'chat', elapsedMs: 100, cacheTimeoutMs: 150 })).toBe(2000);
    expect(groupDeadlineMs({ profile: 'chat', elapsedMs: 2250, cacheTimeoutMs: 150 })).toBe(0);
  });

  it('uses the same 2.4 s budget for embed', () => {
    expect(QUERY_BUDGET_MS.embed).toBe(2400);
    expect(groupDeadlineMs({ profile: 'embed', elapsedMs: 600, cacheTimeoutMs: 150 })).toBe(1650);
  });

  it('caps at 2000 ms and has no voice, eval or media budget', () => {
    expect(GROUP_DEADLINE_CAP_MS).toBe(2000);
    expect(groupDeadlineMs({ profile: 'chat', elapsedMs: 0, cacheTimeoutMs: 0 })).toBe(2000);
    expect(Object.keys(QUERY_BUDGET_MS).sort()).toEqual(['chat', 'embed']);
  });

  it('returns null for voice: voice runs no parallel group', () => {
    expect(groupDeadlineMs({ profile: 'voice', elapsedMs: 0, cacheTimeoutMs: 0 })).toBeNull();
  });

  it('returns null for eval (no timeouts, D-27) and media (no query layer)', () => {
    expect(groupDeadlineMs({ profile: 'eval', elapsedMs: 0, cacheTimeoutMs: 0 })).toBeNull();
    expect(groupDeadlineMs({ profile: 'media', elapsedMs: 0, cacheTimeoutMs: 0 })).toBeNull();
  });

  it('accepts a budget override from QueryParams', () => {
    expect(groupDeadlineMs({ profile: 'chat', elapsedMs: 200, cacheTimeoutMs: 150, queryBudgetMs: 1000 })).toBe(650);
  });

  it('treats a cache that is off as zero cache time and never returns a negative or fractional value', () => {
    expect(groupDeadlineMs({ profile: 'chat', elapsedMs: 700.6, cacheTimeoutMs: 0 })).toBe(1699);
    expect(groupDeadlineMs({ profile: 'chat', elapsedMs: 5000, cacheTimeoutMs: 150 })).toBe(0);
    expect(groupDeadlineMs({ profile: 'chat', elapsedMs: Number.NaN, cacheTimeoutMs: 150 })).toBe(0);
  });
});

describe('kbSharesTimeoutMs (A-12)', () => {
  it('keeps the language-share read at min(translate timeout, 600 ms) for chat, embed, media and voice', () => {
    expect(KB_SHARES_TIMEOUT_CAP_MS).toBe(600);
    expect(kbSharesTimeoutMs('chat', 1750)).toBe(600);
    expect(kbSharesTimeoutMs('embed', 1750)).toBe(600);
    expect(kbSharesTimeoutMs('media', 1750)).toBe(600);
    expect(kbSharesTimeoutMs('chat', 400)).toBe(400);
    expect(kbSharesTimeoutMs('voice', 250)).toBe(250);
  });

  it('leaves the eval profile as it is', () => {
    expect(kbSharesTimeoutMs('eval', 60000)).toBe(60000);
  });
});

describe('transformSignal', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('aborts with reason timeout when the per-transform timeout fires', () => {
    const request = new AbortController();
    const group = groupDeadlineSignal(900);
    const signal = transformSignal(request.signal, group, 600);
    vi.advanceTimersByTime(599);
    expect(signal.aborted).toBe(false);
    vi.advanceTimersByTime(1);
    expect(signal.aborted).toBe(true);
    expect(transformAbortReason(request.signal, signal)).toBe('timeout');
  });

  it('aborts with reason timeout when the group deadline fires first', () => {
    const request = new AbortController();
    const group = groupDeadlineSignal(450);
    const signal = transformSignal(request.signal, group, 900);
    vi.advanceTimersByTime(450);
    expect(signal.aborted).toBe(true);
    expect(transformAbortReason(request.signal, signal)).toBe('timeout');
  });

  it('aborts with reason aborted when the request signal aborts', () => {
    const request = new AbortController();
    const signal = transformSignal(request.signal, groupDeadlineSignal(900), 600);
    vi.advanceTimersByTime(100);
    request.abort();
    expect(signal.aborted).toBe(true);
    expect(transformAbortReason(request.signal, signal)).toBe('aborted');
  });

  it('reports aborted when the request is cancelled even after a timeout', () => {
    const request = new AbortController();
    const signal = transformSignal(request.signal, null, 100);
    vi.advanceTimersByTime(100);
    request.abort();
    expect(transformAbortReason(request.signal, signal)).toBe('aborted');
  });

  it('reports null while nothing has aborted', () => {
    const request = new AbortController();
    const signal = transformSignal(request.signal, null, 100);
    expect(transformAbortReason(request.signal, signal)).toBeNull();
  });

  it('a zero group deadline aborts at once', () => {
    const request = new AbortController();
    const signal = transformSignal(request.signal, groupDeadlineSignal(0), 600);
    vi.advanceTimersByTime(0);
    expect(signal.aborted).toBe(true);
    expect(transformAbortReason(request.signal, signal)).toBe('timeout');
  });

  it('has no group and no timeout when both are null (eval)', () => {
    const request = new AbortController();
    const signal = transformSignal(request.signal, groupDeadlineSignal(null), null);
    vi.advanceTimersByTime(60_000);
    expect(signal.aborted).toBe(false);
    request.abort();
    expect(signal.aborted).toBe(true);
  });

  it('an already-aborted request yields an aborted signal', () => {
    const request = new AbortController();
    request.abort();
    const signal = transformSignal(request.signal, groupDeadlineSignal(900), 600);
    expect(signal.aborted).toBe(true);
    expect(transformAbortReason(request.signal, signal)).toBe('aborted');
  });
});
