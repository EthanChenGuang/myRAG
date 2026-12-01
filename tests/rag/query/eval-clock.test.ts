import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadRagConfig, resetRagConfigForTests } from '@/lib/rag/config';
import { setRagDepsForTests } from '@/lib/rag/deps';
import { evalReferenceNow, resetEvalClock, setEvalClock } from '@/lib/rag/eval-clock';
import { runQueryLayer } from '@/lib/rag/query/run-layer';
import { mintScope } from '@/lib/rag/tenant/scope';
import { createTraceCollector } from '@/lib/rag/trace/collector';
import type { Profile } from '@/lib/rag/types';
import { uninstallDeps } from '../helpers/pipeline-fakes';

const scope = mintScope('single', null, null);
const THIS_WEEK = 'What changed in the sample gateway service this week?';
const PINNED = '2026-11-28T12:00:00.000Z';

async function dateRange(options: { now: string; profile?: Profile; evalEntry?: boolean }) {
  setRagDepsForTests({ now: () => Date.parse(options.now) });
  resetRagConfigForTests();
  const config = loadRagConfig({ RAG_PIPELINE: 'v2', RAG_LEXICAL_SEARCH: 'false', RAG_RERANKER: 'none', RAG_QUERY_LAYER: 'true' });
  const profile = options.profile ?? 'eval';
  const collector = createTraceCollector({ profile, tenantKey: 's:default' });
  const signal = new AbortController().signal;
  const out = await runQueryLayer({
    input: { scope, query: THIS_WEEK, profile, signal, ...(options.evalEntry ? { evalEntry: true as const } : {}) },
    config,
    profile,
    signal,
    collector,
  });
  return out.plan?.date_range ?? null;
}

describe('eval clock: date-relative query handling is reproducible in eval runs', () => {
  beforeEach(() => {
    uninstallDeps();
    resetEvalClock();
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  });

  afterEach(() => {
    uninstallDeps();
    resetEvalClock();
    resetRagConfigForTests();
    vi.restoreAllMocks();
  });

  it('without a pinned clock, "this week" follows the wall clock (the drift the pin removes)', async () => {
    const recorded = await dateRange({ now: '2026-11-28T12:00:00Z' });
    const later = await dateRange({ now: '2026-12-01T12:00:00Z' });
    expect(recorded).toMatchObject({ from_date: '2026-11-23', to_date: '2026-11-29' });
    expect(later).toMatchObject({ from_date: '2026-11-30', to_date: '2026-12-06' });
  });

  it('a pinned clock fixes "this week" for the eval profile whatever the wall clock says', async () => {
    setEvalClock(PINNED);
    for (const now of ['2026-11-28T12:00:00Z', '2026-12-01T12:00:00Z', '2027-03-15T08:00:00Z']) {
      expect(await dateRange({ now })).toMatchObject({ from_date: '2026-11-23', to_date: '2026-11-29' });
    }
  });

  it("the eval route's voice entry follows the pin; voice and chat requests keep the real clock", async () => {
    setEvalClock(PINNED);
    const now = '2026-12-01T12:00:00Z';
    expect(await dateRange({ now, profile: 'voice', evalEntry: true })).toMatchObject({ from_date: '2026-11-23', to_date: '2026-11-29' });
    expect(await dateRange({ now, profile: 'voice' })).toMatchObject({ from_date: '2026-11-30', to_date: '2026-12-06' });
    expect(await dateRange({ now, profile: 'chat' })).toMatchObject({ from_date: '2026-11-30', to_date: '2026-12-06' });
  });

  it('evalReferenceNow falls back to the given clock unless a pin is installed and the request is an eval run', () => {
    const real = () => 42;
    expect(evalReferenceNow({ profile: 'eval' }, real)).toBe(42);
    setEvalClock(PINNED);
    expect(evalReferenceNow({ profile: 'eval' }, real)).toBe(Date.parse(PINNED));
    expect(evalReferenceNow({ profile: 'voice', evalEntry: true }, real)).toBe(Date.parse(PINNED));
    for (const profile of ['chat', 'embed', 'voice', 'media'] as const) expect(evalReferenceNow({ profile }, real)).toBe(42);
    resetEvalClock();
    expect(evalReferenceNow({ profile: 'eval' }, real)).toBe(42);
  });

  it('refuses a pin that is not an ISO 8601 UTC instant', () => {
    for (const bad of ['', 'yesterday', '2026-11-28', '2026-13-01T00:00:00Z', '2026-11-28T12:00:00+01:00']) {
      expect(() => setEvalClock(bad)).toThrow(/eval clock/);
    }
  });
});
