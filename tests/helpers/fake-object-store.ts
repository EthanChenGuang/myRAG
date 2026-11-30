import { randomUUID } from 'node:crypto';
import { OBJECT_KEY_PATTERN, ObjectStoreError, setObjectStoreForTests, type ObjectStore, type StoredObject } from '@/lib/rag/ingest/object-store';

type Operation = 'put' | 'get' | 'remove' | 'exists' | 'list' | 'sign';

export interface FakeObjectStore extends ObjectStore {
  readonly objects: Map<string, { bytes: Uint8Array; contentType: string }>;
  /** Every call in order, with the key it named. */
  readonly calls: Array<{ op: Operation; key: string }>;
  /** Makes every later call of the named operations fail as a storage outage does. */
  failOn(...operations: Operation[]): void;
  /** Makes the calls the predicate accepts fail, for example only the puts of one artifact. */
  failIf(predicate: (op: Operation, key: string) => boolean): void;
  heal(): void;
  keys(): string[];
  /** Every signedUrl call with its arguments. */
  readonly signCalls: Array<{ key: string; expiresIn: number; download: boolean }>;
  /** The store's clock in epoch milliseconds; a test moves it to expire issued URLs. */
  now: () => number;
  /** Whether a URL this store issued still opens: `ok` before its expiry, `expired` after, `unknown` for any other URL. */
  redeem(url: string): 'ok' | 'expired' | 'unknown';
}

const FAKE_SIGN_PATH = '/storage/v1/object/sign/fake/';

function storageOrigin(): string {
  try {
    return new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? '').origin;
  } catch {
    return 'http://storage.invalid';
  }
}

/** An in-memory store that refuses every key Supabase Storage refuses, so a key that is not plain ASCII fails the test. */
export function createFakeObjectStore(): FakeObjectStore {
  const objects = new Map<string, { bytes: Uint8Array; contentType: string }>();
  const calls: Array<{ op: Operation; key: string }> = [];
  const signCalls: Array<{ key: string; expiresIn: number; download: boolean }> = [];
  const issued = new Map<string, { key: string; expiresAt: number }>();
  let serial = 0;
  let failing = new Set<Operation>();
  let failingWhen: ((op: Operation, key: string) => boolean) | null = null;

  function enter(op: Operation, key: string, signal?: AbortSignal): void {
    signal?.throwIfAborted();
    calls.push({ op, key });
    if (!OBJECT_KEY_PATTERN.test(key) || key === '') throw new ObjectStoreError(op, 400);
    if (failing.has(op) || failingWhen?.(op, key)) throw new ObjectStoreError(op, 503);
  }

  const store: FakeObjectStore = {
    objects,
    calls,
    signCalls,
    now: () => Date.now(),
    redeem(url) {
      const token = new URL(url).searchParams.get('token');
      const entry = token === null ? undefined : issued.get(token);
      if (!entry || !url.startsWith(`${storageOrigin()}${FAKE_SIGN_PATH}`)) return 'unknown';
      return store.now() < entry.expiresAt ? 'ok' : 'expired';
    },
    failOn(...operations) {
      failing = new Set(operations);
    },
    failIf(predicate) {
      failingWhen = predicate;
    },
    heal() {
      failing = new Set();
      failingWhen = null;
    },
    keys() {
      return [...objects.keys()].sort();
    },
    async put(key, bytes, options) {
      enter('put', key, options.signal);
      objects.set(key, { bytes: new Uint8Array(bytes), contentType: options.contentType });
    },
    async get(key, options) {
      enter('get', key, options?.signal);
      const found = objects.get(key);
      if (!found) return null;
      const stored: StoredObject = { bytes: new Uint8Array(found.bytes), contentType: found.contentType };
      return stored;
    },
    async remove(key, options) {
      enter('remove', key, options?.signal);
      objects.delete(key);
    },
    async exists(key, options) {
      enter('exists', key, options?.signal);
      return objects.has(key);
    },
    async list(prefix, options) {
      enter('list', prefix, options?.signal);
      if (!prefix.endsWith('/')) throw new ObjectStoreError('list', 400);
      return [...objects.keys()].filter((key) => key.startsWith(prefix)).sort();
    },
    async signedUrl(key, options) {
      enter('sign', key, options.signal);
      if (!Number.isInteger(options.expiresIn) || options.expiresIn < 1 || options.expiresIn > 3600) throw new ObjectStoreError('sign', 400);
      const download = options.download === true;
      signCalls.push({ key, expiresIn: options.expiresIn, download });
      if (!objects.has(key)) return null;
      serial += 1;
      const token = `fake-sign-token-${serial}-${randomUUID()}`;
      issued.set(token, { key, expiresAt: store.now() + options.expiresIn * 1000 });
      return `${storageOrigin()}${FAKE_SIGN_PATH}${encodeURIComponent(key)}?token=${token}${download ? '&download=' : ''}`;
    },
  };
  return store;
}

export function installFakeObjectStore(): FakeObjectStore {
  const store = createFakeObjectStore();
  setObjectStoreForTests(store);
  return store;
}
