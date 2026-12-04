export interface FirstTokenTiming {
  /** Request received to the first answer text delta. */
  requestToFirstTokenMs: number;
  /** Model call started to the first answer text delta. */
  modelToFirstTokenMs: number;
  /** Retrieval duration of this request (0 when retrieval did not run). */
  retrievalMs: number;
  /** Request received to model call started, retrieval included. */
  preModelMs: number;
}

export interface FirstTokenTimerInput {
  requestStartedAt: number;
  modelStartedAt: number;
  retrievalMs: number;
  now?: () => number;
  onFirstToken(timing: FirstTokenTiming): void;
}

const FIRST_TOKEN_TYPES = new Set(['text-delta', 'reasoning-delta']);

/**
 * Passes every UI message chunk through unchanged and reports, once, the timing of the first text or reasoning delta.
 * Numbers only; no chunk content is read beyond its type.
 */
export function withFirstTokenTiming<T extends { type: string }>(
  stream: ReadableStream<T>,
  input: FirstTokenTimerInput,
): ReadableStream<T> {
  const now = input.now ?? Date.now;
  let reported = false;
  return stream.pipeThrough(
    new TransformStream<T, T>({
      transform(chunk, controller) {
        if (!reported && FIRST_TOKEN_TYPES.has(chunk.type)) {
          reported = true;
          const at = now();
          try {
            input.onFirstToken({
              requestToFirstTokenMs: at - input.requestStartedAt,
              modelToFirstTokenMs: at - input.modelStartedAt,
              retrievalMs: input.retrievalMs,
              preModelMs: input.modelStartedAt - input.requestStartedAt,
            });
          } catch {
            // timing is diagnostic only
          }
        }
        controller.enqueue(chunk);
      },
    }),
  );
}
