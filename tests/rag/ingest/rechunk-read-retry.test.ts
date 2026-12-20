import { afterEach, describe, expect, it } from 'vitest';
import { PARSE_ARTIFACT, loadArtifact, type ArtifactContext } from '@/lib/rag/ingest/artifacts';
import { ObjectStoreError, setObjectStoreForTests, type ObjectStore, type StoredObject } from '@/lib/rag/ingest/object-store';
import { READ_ATTEMPTS, isTransientStoreError, withReadRetry } from '@/lib/rag/ingest/rechunk/read-retry';

const PARSED: StoredObject = { bytes: new TextEncoder().encode('# parsed'), contentType: 'text/markdown' };

function fakeStore(failures: Array<ObjectStoreError | 'missing'>, result: StoredObject | null = PARSED) {
  let calls = 0;
  const store = {
    async get() {
      const failure = failures[calls];
      calls += 1;
      if (failure === 'missing') return null;
      if (failure) throw failure;
      return result;
    },
  } as unknown as ObjectStore;
  return { store, calls: () => calls };
}

function context(signal: AbortSignal): ArtifactContext {
  return {
    identity: { tenantKey: 's:default' },
    document: { lineageId: '00000000-0000-4000-8000-000000000001', version: 1 },
    signal,
    state: { artifacts: {} },
  } as ArtifactContext;
}

function harness() {
  const waits: number[] = [];
  const controller = new AbortController();
  const options = {
    signal: controller.signal,
    sleep: async (ms: number) => {
      waits.push(ms);
    },
    random: () => 0.5,
  };
  return { waits, controller, options };
}

describe('rechunk stored-artifact read retry', () => {
  afterEach(() => {
    setObjectStoreForTests(null as unknown as ObjectStore);
  });

  it('returns the object after transient failures, waiting about 0.5 s and then 1 s', async () => {
    const fake = fakeStore([new ObjectStoreError('get', 503), new ObjectStoreError('get', null)]);
    setObjectStoreForTests(fake.store);
    const { waits, options } = harness();
    const stored = await withReadRetry(() => loadArtifact(context(options.signal), PARSE_ARTIFACT), options);
    expect(new TextDecoder().decode(stored!.bytes)).toBe('# parsed');
    expect(fake.calls()).toBe(3);
    expect(waits).toEqual([500, 1000]);
  });

  it('gives up after three attempts with the same error kind', async () => {
    const fake = fakeStore([new ObjectStoreError('get', 502), new ObjectStoreError('get', 500), new ObjectStoreError('get', 504), new ObjectStoreError('get', 504)]);
    setObjectStoreForTests(fake.store);
    const { waits, options } = harness();
    const error = await withReadRetry(() => loadArtifact(context(options.signal), PARSE_ARTIFACT), options).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ObjectStoreError);
    expect((error as ObjectStoreError).op).toBe('get');
    expect((error as ObjectStoreError).status).toBe(504);
    expect(fake.calls()).toBe(READ_ATTEMPTS);
    expect(waits).toHaveLength(READ_ATTEMPTS - 1);
  });

  it('does not retry a missing object (404 reads as null)', async () => {
    const fake = fakeStore(['missing']);
    setObjectStoreForTests(fake.store);
    const { waits, options } = harness();
    expect(await withReadRetry(() => loadArtifact(context(options.signal), PARSE_ARTIFACT), options)).toBeNull();
    expect(fake.calls()).toBe(1);
    expect(waits).toEqual([]);
  });

  it('does not retry 404, permission or key errors', async () => {
    for (const failure of [new ObjectStoreError('get', 404), new ObjectStoreError('get', 403), new ObjectStoreError('get', 401), new ObjectStoreError('key', 400)]) {
      const fake = fakeStore([failure]);
      setObjectStoreForTests(fake.store);
      const { waits, options } = harness();
      await expect(withReadRetry(() => loadArtifact(context(options.signal), PARSE_ARTIFACT), options)).rejects.toBe(failure);
      expect(fake.calls()).toBe(1);
      expect(waits).toEqual([]);
    }
  });

  it('stops retrying once the run is aborted', async () => {
    const fake = fakeStore([new ObjectStoreError('get', 503), new ObjectStoreError('get', 503)]);
    setObjectStoreForTests(fake.store);
    const { controller, options } = harness();
    options.sleep = async () => {
      controller.abort();
    };
    await expect(withReadRetry(() => loadArtifact(context(options.signal), PARSE_ARTIFACT), options)).rejects.toBeInstanceOf(ObjectStoreError);
    expect(fake.calls()).toBe(2);
  });

  it('classifies transient failures', () => {
    expect(isTransientStoreError(new ObjectStoreError('get', null))).toBe(true);
    expect(isTransientStoreError(new ObjectStoreError('get', 429))).toBe(true);
    expect(isTransientStoreError(new ObjectStoreError('get', 408))).toBe(true);
    expect(isTransientStoreError(new ObjectStoreError('get', 404))).toBe(false);
    expect(isTransientStoreError(new Error('boom'))).toBe(false);
  });
});
