import type { Profile } from './types';

const ISO_UTC_INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/;

let pinned: number | null = null;

/**
 * Eval harness only: the instant date-relative query handling reads as "now" in eval runs, so an item such as "this week"
 * resolves to the same range on every run. Production never installs it, and it applies only to the eval profile and the
 * eval route's voice entry (evalReferenceNow).
 */
export function setEvalClock(iso: string): void {
  const at = ISO_UTC_INSTANT.test(iso) ? Date.parse(iso) : Number.NaN;
  if (!Number.isFinite(at) || new Date(at).toISOString().slice(0, 19) !== iso.slice(0, 19)) {
    throw new Error(`[Eval Harness] eval clock must be an ISO 8601 UTC instant (YYYY-MM-DDTHH:MM:SSZ), got ${JSON.stringify(iso)}`);
  }
  pinned = at;
}

export function resetEvalClock(): void {
  pinned = null;
}

/** The "now" for date-relative query handling: the pinned eval clock for an eval run, else the given clock. */
export function evalReferenceNow(input: { profile: Profile; evalEntry?: boolean }, fallback: () => number): number {
  if (pinned === null) return fallback();
  if (input.profile === 'eval' || (input.profile === 'voice' && input.evalEntry === true)) return pinned;
  return fallback();
}
