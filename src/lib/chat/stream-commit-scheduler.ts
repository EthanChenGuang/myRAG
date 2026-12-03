export interface StreamCommitScheduler {
  /** Asks for a commit of the latest streamed state: at once when the interval has passed, else once at its end. */
  request(): void;
  /** Commits a pending request now and cancels its timer; does nothing when no request is pending. */
  flush(): void;
  /** Drops a pending request without committing it. */
  cancel(): void;
}

export interface StreamCommitSchedulerOptions {
  intervalMs?: number;
  now?: () => number;
  setTimer?: (_callback: () => void, _ms: number) => unknown;
  clearTimer?: (_handle: unknown) => void;
}

export const STREAM_COMMIT_INTERVAL_MS = 50;

/**
 * Coalesces per-token UI commits while an answer streams: the first token is committed at once, later ones at most once
 * per interval, so a slow render of a long conversation cannot fall behind the stream and show the answer all at once.
 */
export function createStreamCommitScheduler(
  commit: () => void,
  options: StreamCommitSchedulerOptions = {},
): StreamCommitScheduler {
  const intervalMs = options.intervalMs ?? STREAM_COMMIT_INTERVAL_MS;
  const now = options.now ?? (() => Date.now());
  const setTimer = options.setTimer ?? ((callback: () => void, ms: number) => setTimeout(callback, ms));
  const clearTimer = options.clearTimer ?? ((handle: unknown) => clearTimeout(handle as ReturnType<typeof setTimeout>));

  let lastCommit = Number.NEGATIVE_INFINITY;
  let timer: unknown = null;
  let pending = false;

  const run = () => {
    timer = null;
    if (!pending) return;
    pending = false;
    lastCommit = now();
    commit();
  };

  return {
    request() {
      pending = true;
      if (timer !== null) return;
      const elapsed = now() - lastCommit;
      if (elapsed >= intervalMs) {
        run();
        return;
      }
      timer = setTimer(run, intervalMs - elapsed);
    },
    flush() {
      if (timer !== null) {
        clearTimer(timer);
        timer = null;
      }
      run();
    },
    cancel() {
      if (timer !== null) {
        clearTimer(timer);
        timer = null;
      }
      pending = false;
    },
  };
}
