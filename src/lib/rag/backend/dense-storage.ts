import type { DenseStorageOutcome, DenseStorageReason } from './types';

export interface DenseStorageEntry {
  outcome: DenseStorageOutcome;
  reason?: DenseStorageReason;
}

/**
 * VEC-05: the stage counts of one search stage's halfvec requests (requested, served by each storage, and per reason); empty when no call
 * reported a storage outcome, so a float4 deployment adds no key.
 */
export function denseStorageCounts(entries: readonly DenseStorageEntry[]): Record<string, number> {
  if (entries.length === 0) return {};
  const counts: Record<string, number> = { dense_storage_requested: entries.length };
  for (const entry of entries) {
    const served = entry.outcome === 'halfvec' ? 'dense_storage_served_halfvec' : 'dense_storage_served_float4';
    counts[served] = (counts[served] ?? 0) + 1;
    if (entry.reason) {
      const key = `dense_storage_reason_${entry.reason}`;
      counts[key] = (counts[key] ?? 0) + 1;
    }
  }
  return counts;
}
