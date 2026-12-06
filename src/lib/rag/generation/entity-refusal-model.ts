import type { LanguageModelV3, LanguageModelV3StreamPart, LanguageModelV3Usage } from '@ai-sdk/provider';
import { NO_ANSWER_SENTINEL } from './sentinel';

const ZERO_USAGE: LanguageModelV3Usage = {
  inputTokens: { total: 0, noCache: 0, cacheRead: 0, cacheWrite: 0 },
  outputTokens: { total: 0, text: 0, reasoning: 0 },
};

/**
 * RAG_ENTITY_MISMATCH_REFUSAL: the turn was refused before generation, so no provider is called. This local model answers the
 * no-answer sentinel in one text block, and the turn's own answer chain (forced sentinel, guard, notices) turns it into the
 * registry refusal, so the stream keeps the shape of an answered turn. Nothing leaves the process.
 */
export function entityRefusalModel(modelId: string): LanguageModelV3 {
  return {
    specificationVersion: 'v3',
    provider: 'rag-entity-refusal',
    modelId,
    supportedUrls: {},
    async doGenerate() {
      return {
        content: [{ type: 'text', text: NO_ANSWER_SENTINEL }],
        finishReason: { unified: 'stop', raw: 'stop' },
        usage: ZERO_USAGE,
        warnings: [],
      };
    },
    async doStream() {
      const parts: LanguageModelV3StreamPart[] = [
        { type: 'stream-start', warnings: [] },
        { type: 'text-start', id: 'entity-refusal' },
        { type: 'text-delta', id: 'entity-refusal', delta: NO_ANSWER_SENTINEL },
        { type: 'text-end', id: 'entity-refusal' },
        { type: 'finish', finishReason: { unified: 'stop', raw: 'stop' }, usage: ZERO_USAGE },
      ];
      return {
        stream: new ReadableStream<LanguageModelV3StreamPart>({
          start(controller) {
            for (const part of parts) controller.enqueue(part);
            controller.close();
          },
        }),
      };
    },
  };
}
