import { describe, expect, it } from 'vitest';
import { denseStorageCounts } from '@/lib/rag/backend/dense-storage';
import { legacyDenseStorageRecorder } from '@/lib/rag/backend/supabase-rpc';
import { sanitizeStageCounts } from '@/lib/rag/trace/collector';

describe('dense storage stage counts (VEC-05)', () => {
  it('is empty when no call reported, so a float4 stage gains no key', () => {
    expect(denseStorageCounts([])).toEqual({});
    expect(legacyDenseStorageRecorder().counts()).toEqual({});
  });

  it('counts requested, served and per-reason calls with keys the trace keeps', () => {
    const counts = denseStorageCounts([
      { outcome: 'unavailable', reason: 'rpc_error' },
      { outcome: 'unavailable', reason: 'rpc_error' },
      { outcome: 'halfvec', reason: 'ready' },
      { outcome: 'unavailable', reason: 'refused' },
    ]);
    expect(counts).toEqual({
      dense_storage_requested: 4,
      dense_storage_served_float4: 3,
      dense_storage_served_halfvec: 1,
      dense_storage_reason_rpc_error: 2,
      dense_storage_reason_ready: 1,
      dense_storage_reason_refused: 1,
    });
    expect(sanitizeStageCounts(counts)).toEqual(counts);
  });

  it('the legacy recorder keeps its detail code and adds the counts', () => {
    const recorder = legacyDenseStorageRecorder();
    recorder.onDenseStorage('unavailable', 'invalid_reply');
    expect(recorder.code()).toBe('dense_storage_unavailable');
    expect(recorder.counts()).toEqual({ dense_storage_requested: 1, dense_storage_served_float4: 1, dense_storage_reason_invalid_reply: 1 });
  });
});
