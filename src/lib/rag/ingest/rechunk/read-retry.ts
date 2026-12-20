import { ObjectStoreError } from '../object-store';

export const READ_ATTEMPTS = 3;
/** Waits before the second and third attempts; a fourth would wait 2 s. */
export const READ_BACKOFF_MS = [500, 1000, 2000] as const;

export interface ReadRetryOptions {
  signal: AbortSignal;
  sleep?: (ms: number, signal: AbortSignal) => Promise<void>;
  random?: () => number;
}

/** A store failure worth another try: no HTTP status (network, client), a timeout, rate limiting or a 5xx. Never a key refusal, 4xx or 404. */
export function isTransientStoreError(error: unknown): boolean {
  if (!(error instanceof ObjectStoreError) || error.op === 'key') return false;
  const { status } = error;
  return status === null || status === 408 || status === 425 || status === 429 || status >= 500;
}

function abortableSleep(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(signal.reason ?? new DOMException('aborted', 'AbortError'));
      return;
    }
    const onAbort = (): void => {
      clearTimeout(timer);
      reject(signal.reason ?? new DOMException('aborted', 'AbortError'));
    };
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    signal.addEventListener('abort', onAbort, { once: true });
  });
}

/** Runs one stored-artifact read up to READ_ATTEMPTS times, waiting about 0.5 s, then 1 s (jittered ±25%) between attempts; rethrows the last error. */
export async function withReadRetry<T>(read: () => Promise<T>, options: ReadRetryOptions): Promise<T> {
  const sleep = options.sleep ?? abortableSleep;
  const random = options.random ?? Math.random;
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await read();
    } catch (error) {
      if (options.signal.aborted || attempt >= READ_ATTEMPTS || !isTransientStoreError(error)) throw error;
      const base = READ_BACKOFF_MS[Math.min(attempt - 1, READ_BACKOFF_MS.length - 1)];
      await sleep(Math.round(base * (0.75 + random() * 0.5)), options.signal);
    }
  }
}
