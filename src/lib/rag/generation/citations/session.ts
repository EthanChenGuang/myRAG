import type { LanguageModel, ModelMessage, StreamTextTransform, ToolSet } from 'ai';
import { z } from 'zod/v3';
import { stripCitationMarkers } from '@/lib/citations/marker-grammar';
import { CitationRecordSchema, type CitationRecord } from '@/lib/rag-eval/contracts.generated';
import type { ExtractedURL } from '@/lib/url-extractor';
import { formatGuardedLinks } from '../../security/link-section';
import { buildClaudeContextReplacement, docsFromBlocks } from '../../context/wrap';
import { readSecurityConfig } from '../../security/config';
import type { CitationLabeler, ContextBlock, UsedDocument } from '../../types';
import { readAnswerConfig } from '../answer-config';
import type { TextsSource } from '../answer-turn';
import type { GenerationConfig } from '../config';
import { createEnhancedRAGPrompt } from '../prompt';
import { createMarkerParser, type MarkerParser } from './marker-parser';
import { buildAliasMap, createCitationLabeler, type AliasMap } from './blocks';
import { claudeDecomposedAnswerBlock, createClaudeProvider, startClaudeCitationStream, type ClaudeCitationStream } from './claude';
import type { DecomposedAnswerInput } from '../decomposed-answer';
import type { FallbackReason } from './fallback';
import { attachedDocumentsText, citationInstructionFor, groundingPerSentenceText } from './instructions';
import { anthropicIdFor } from './models';
import { buildCitationRecords, capQuotes } from './record';
import {
  preRetrievalCitations,
  selectCitationStrategy,
  type CitationRagMode,
  type CitationStrategyConfig,
  type CitationStrategyId,
  type ClaudeTurnFacts,
} from './strategy';
import { aliasParserTransform, finishGateTransform } from './transforms';

export interface CitationCapabilities {
  citations: boolean;
}

export interface CitationSessionInput {
  capabilities: CitationCapabilities | null | undefined;
  ragMode: CitationRagMode;
  modelId: string;
  language: string;
  /** D-10: `registry` reads the instruction texts from the language registry in `language`; absent means legacy. */
  textsSource?: TextsSource;
  config: CitationStrategyConfig & Partial<Pick<GenerationConfig, 'anthropicBaseUrl'>>;
  /** Absent: the direct Claude path is never chosen. */
  facts?: ClaudeTurnFacts;
  /** RAG_CONTEXT_TAGGING; read from the environment when absent. */
  contextTagging?: boolean;
  /** D-20 RAG_CITATION_PER_SENTENCE (already off when citations are off); read from the environment when absent. */
  perSentence?: boolean;
  /**
   * D-26: the post-generation access recheck; resolves to the visible ids among the chunk ids of the attached blocks and rejects when
   * the check cannot run (every citation is then dropped). Absent means no access recheck transform, and the stream is unchanged.
   */
  recheck?: (chunkIds: readonly string[]) => Promise<ReadonlySet<string>>;
  /** Phase 6.2 P-30: on an Auto turn, the two routing ids; the labeler is on when either would turn it on. */
  routingCandidates?: readonly string[];
}

/** D-26: the outcome of the access recheck, ids only. */
export interface CitationAccessCheck {
  /** Citations dropped because they named a chunk or document the caller may not see, or because the check failed. */
  violations: number;
  failed: boolean;
  /** Chunk and document ids of the dropped citations (a failed check drops every citation, so it lists them all). */
  chunkIds: string[];
  documentIds: string[];
}

export interface ClaudeStartInput {
  system: string;
  /** Earlier turns, already stripped of markers. */
  history: ModelMessage[];
  question: string;
  reasoning: boolean;
  abortSignal: AbortSignal;
  /** Phase 5.2 D-29: the turn's output cap; absent keeps CLAUDE_MAX_OUTPUT_TOKENS. */
  outputCap?: number | null;
  onError(error: unknown): void;
  fetch?: typeof fetch;
  /** Phase 5.2 D-35: transforms after the marker and alias transforms (the output guard); absent adds none. */
  extraTransforms?: Array<StreamTextTransform<ToolSet>>;
  /** RAG_ENTITY_MISMATCH_REFUSAL: the local refusal model; the Anthropic provider is then never called. */
  model?: LanguageModel;
}

export interface CitationFinishMetadata {
  citations?: CitationRecord[];
  citationStrategy?: CitationStrategyId;
  invalidCitations?: number;
  /** D-26: set only when the access recheck dropped at least one citation; nothing in the answer text marks it (UI-SPEC decision 14). */
  accessViolations?: number;
}

export interface HistoryMessage {
  role: string;
  content: unknown;
}

export interface CitationSession {
  /** Passed to runRetrieval; undefined when citations cannot apply to this turn. */
  readonly labeler: CitationLabeler | undefined;
  readonly strategy: CitationStrategyId | null;
  /** Why the direct Claude call was given up for chunk-alias; null when it was not. */
  readonly fallbackReason: FallbackReason | null;
  /** Phase 6.2 P-30: the model decided after retrieval; only before attach, never `auto`. */
  setFinalModel(modelId: string): void;
  /** The model the strategy and the direct Claude call use. */
  finalModel(): string;
  /** Binds the final context blocks that were sent to the model; null when no context was sent. */
  attach(result: { blocks?: ContextBlock[]; links?: ExtractedURL[]; usedDocuments?: readonly UsedDocument[] } | null): void;
  /**
   * 05.2.1 WR-06: keeps only these aliases of the attached map (the blocks the model actually received); a marker for any
   * other alias is then invalid. No-op without an active strategy.
   */
  restrictAliases(keep: ReadonlySet<string>): void;
  /** On a Claude turn the OpenRouter prompt is the fallback prompt, so it carries the alias instruction too. */
  decorateSystemPrompt(prompt: string): string;
  /** D-09: {{context}} becomes the attached-documents sentence, the image captions and the links section; with RAG_CONTEXT_TAGGING the notice, reminder and a documents element wrap them (5.1 D-05). */
  claudeSystemPrompt(basePrompt: string, options?: { decomposedAnswer?: DecomposedAnswerInput }): string;
  /** Starts the direct call; only on a claude-citations turn. */
  startClaude(input: ClaudeStartInput): ClaudeCitationStream;
  /** D-10: one switch from the direct call to chunk-alias on the OpenRouter path. */
  fallback(reason: FallbackReason): void;
  /** Removes markers from earlier assistant turns; aliases belong to the request that made them. */
  stripHistory<T extends HistoryMessage>(messages: T[]): T[];
  /**
   * Repeats the alias instruction at the start of the final user message, so a later turn whose history carries no markers
   * still sees it next to the question; the question stays last. No-op without a marker strategy or a final user message.
   */
  remindQuestion<T extends HistoryMessage>(messages: T[]): T[];
  transforms(): Array<StreamTextTransform<ToolSet>>;
  /** A non-streamed chunk-alias answer: parses the whole text once, as the stream transform would, then awaits the access recheck. */
  ingestFullText(text: string): Promise<void>;
  finishMetadata(): CitationFinishMetadata;
  /** The validated records with full quotes, for the answer record; null when no strategy is active. */
  fullRecords(): { citations: CitationRecord[]; invalidCitations: number } | null;
  answerText(): string;
  /** The aliases of the attached AliasMap (empty when no strategy is active); a marker for any other alias never cites. */
  aliases(): ReadonlySet<string>;
  /** D-33: markers cut in half at a text-part end or at the stream end; dropped, never guessed. */
  truncatedMarkers(): number;
  /** D-26: runs the access recheck once (no-op without `recheck`); never rejects. */
  settleAccessCheck(): Promise<void>;
  /** D-26: null without `recheck` or without an active strategy. */
  accessCheck(): CitationAccessCheck | null;
}

const CitationListSchema = z.array(CitationRecordSchema);

function stripContent(content: unknown): unknown {
  if (typeof content === 'string') return stripCitationMarkers(content);
  if (!Array.isArray(content)) return content;
  return content.map((part) =>
    part && typeof part === 'object' && (part as { type?: unknown }).type === 'text' && typeof (part as { text?: unknown }).text === 'string'
      ? { ...part, text: stripCitationMarkers((part as { text: string }).text) }
      : part,
  );
}

function logFailure(reason: string, counts: Record<string, number>): void {
  console.warn('[Citations] Citation validation skipped:', { reason, ...counts });
}

export function createCitationSession(input: CitationSessionInput): CitationSession {
  const capable = preRetrievalCitations({
    config: input.config,
    modelId: input.modelId,
    capabilities: input.capabilities,
    ragMode: input.ragMode,
    ...(input.facts ? { facts: input.facts } : {}),
    ...(input.routingCandidates?.length ? { candidateModelIds: input.routingCandidates } : {}),
  });
  const labeler = capable ? createCitationLabeler() : undefined;
  let modelId = input.modelId;
  let attached = false;
  const perSentence = input.perSentence ?? readAnswerConfig().citationPerSentence;

  let strategy: CitationStrategyId | null = null;
  let fallbackReason: FallbackReason | null = null;
  let claude: ClaudeCitationStream | null = null;
  let sideBlocks: ContextBlock[] = [];
  let links: ExtractedURL[] = [];
  let aliasMap: AliasMap | null = null;
  let parser: MarkerParser | null = null;
  let failed = false;
  let finished: { citations: CitationRecord[]; invalidCitations: number } | null = null;
  let full: CitationRecord[] = [];
  let answer = '';
  let truncated = 0;
  let accessRun: Promise<void> | null = null;
  let accessState: 'pending' | 'done' | 'failed' = 'pending';
  let deniedChunks: ReadonlySet<string> = new Set();
  let deniedDocuments: ReadonlySet<string> = new Set();

  const recheck = input.recheck;

  const settleAccess = (): Promise<void> => {
    if (!recheck) return Promise.resolve();
    if (accessRun) return accessRun;
    const blocks = aliasMap?.ordered ?? [];
    accessRun = (async () => {
      const asked = [...new Set(blocks.flatMap((block) => block.chunkIds).map((id) => id.toLowerCase()))];
      try {
        const visible = asked.length === 0 ? new Set<string>() : await recheck(asked);
        const seen = new Set([...visible].map((id) => id.toLowerCase()));
        const chunks = new Set(asked.filter((id) => !seen.has(id)));
        const documents = new Set<string>();
        for (const block of blocks) {
          if (block.chunkIds.some((id) => chunks.has(id.toLowerCase()))) documents.add(block.documentId.toLowerCase());
        }
        deniedChunks = chunks;
        deniedDocuments = documents;
        accessState = 'done';
      } catch {
        accessState = 'failed';
        console.warn('[RAG Access] citation recheck failed; every citation dropped', { blocks: blocks.length });
      }
    })();
    return accessRun;
  };

  const deniedRecord = (record: CitationRecord): boolean => {
    if (!recheck) return false;
    if (accessState !== 'done') return true;
    return deniedDocuments.has(record.documentId.toLowerCase()) || record.chunkIds.some((id) => deniedChunks.has(id.toLowerCase()));
  };

  const accessFiltered = <T extends { citations: CitationRecord[]; invalidCitations: number }>(
    result: T,
  ): { citations: CitationRecord[]; invalidCitations: number; dropped: CitationRecord[] } => {
    if (!recheck) return { citations: result.citations, invalidCitations: result.invalidCitations, dropped: [] };
    const kept: CitationRecord[] = [];
    const dropped: CitationRecord[] = [];
    for (const record of result.citations) (deniedRecord(record) ? dropped : kept).push(record);
    return { citations: kept.map((record, index) => ({ ...record, n: index + 1 })), invalidCitations: result.invalidCitations, dropped };
  };

  const claudeBasePrompt = (basePrompt: string): string => {
    const tagging = input.contextTagging ?? readSecurityConfig().contextTagging;
    if (tagging) {
      const context = buildClaudeContextReplacement({
        attachedSentence: attachedDocumentsText(input.language, input.textsSource),
        docs: docsFromBlocks(sideBlocks, { links }),
      });
      return createEnhancedRAGPrompt(basePrompt, context, input.ragMode);
    }
    const context = [attachedDocumentsText(input.language, input.textsSource), ...sideBlocks.map((block) => block.text), formatGuardedLinks(links)]
      .filter((part) => part.trim().length > 0)
      .join('\n\n');
    return createEnhancedRAGPrompt(basePrompt, context, input.ragMode);
  };

  const fail = (reason: string) => {
    if (failed) return;
    failed = true;
    logFailure(reason, { blocks: aliasMap?.ordered.length ?? 0, answerChars: answer.length });
  };

  const finalize = () => {
    if (finished || !parser || !aliasMap || !strategy) return finished;
    if (strategy === 'claude-citations') {
      if (!claude) return null;
      const result = claude.citations();
      try {
        finished = { citations: CitationListSchema.parse(capQuotes(result.citations)), invalidCitations: result.invalidCitations };
        full = result.citations;
      } catch {
        fail('record_error');
        finished = { citations: [], invalidCitations: 0 };
      }
      return finished;
    }
    if (failed) {
      finished = { citations: [], invalidCitations: 0 };
      return finished;
    }
    try {
      const parsed = parser.finish();
      truncated = parsed.truncatedMarkers ?? 0;
      const records = CitationListSchema.parse(buildCitationRecords(parsed.valid, aliasMap, strategy));
      finished = { citations: CitationListSchema.parse(capQuotes(records)), invalidCitations: parsed.invalidCitations };
      full = records;
      if (records.length === 0 && answer.trim().length > 0) {
        console.warn('[Citations] Answer finished without a valid marker:', {
          blocks: aliasMap.ordered.length,
          invalidCitations: parsed.invalidCitations,
          answerChars: answer.length,
        });
      }
    } catch {
      fail('record_error');
      finished = { citations: [], invalidCitations: 0 };
    }
    return finished;
  };

  return {
    labeler,
    get strategy() {
      return strategy;
    },
    get fallbackReason() {
      return fallbackReason;
    },
    setFinalModel(next) {
      const value = next.trim();
      if (value === '' || value.toLowerCase() === 'auto') throw new Error('the final model must be a concrete model id');
      if (attached) throw new Error('the final model is set before attach');
      modelId = value;
    },
    finalModel() {
      return modelId;
    },
    attach(result) {
      attached = true;
      if (!labeler) return;
      try {
        const map = buildAliasMap(result?.blocks, result?.usedDocuments);
        strategy = selectCitationStrategy({
          modelId,
          turn: {
            capabilities: { citations: true },
            ragMode: input.ragMode,
            aliasCount: map.ordered.length,
            ...(input.facts ? { facts: input.facts } : {}),
          },
          config: input.config,
        });
        if (strategy) {
          aliasMap = map;
          parser = createMarkerParser({ aliases: map.aliases });
          sideBlocks = (result?.blocks ?? []).filter((block) => block.isImage);
          links = result?.links ?? [];
        }
      } catch {
        strategy = null;
        logFailure('alias_map_error', { blocks: result?.blocks?.length ?? 0 });
      }
    },
    restrictAliases(keep) {
      if (!strategy || !aliasMap) return;
      const ordered = aliasMap.ordered.filter((block) => keep.has(block.alias));
      aliasMap = {
        ...aliasMap,
        aliases: new Set(ordered.map((block) => block.alias)),
        byAlias: new Map(ordered.map((block) => [block.alias, block])),
        ordered,
      };
      parser = createMarkerParser({ aliases: aliasMap.aliases });
    },
    decorateSystemPrompt(prompt) {
      if (strategy !== 'chunk-alias' && strategy !== 'claude-citations') return prompt;
      return `${prompt}\n\n${citationInstructionFor(input.language, input.textsSource, perSentence)}`;
    },
    claudeSystemPrompt(basePrompt, options) {
      const prompt = claudeBasePrompt(basePrompt);
      const grounded = perSentence ? `${prompt}\n\n${groundingPerSentenceText(input.language)}` : prompt;
      const block = options?.decomposedAnswer ? claudeDecomposedAnswerBlock(options.decomposedAnswer, aliasMap) : null;
      return block ? `${grounded}\n\n${block}` : grounded;
    },
    startClaude(start) {
      if (strategy !== 'claude-citations' || !aliasMap || claude) {
        throw new Error('the direct Claude call needs an unstarted claude-citations turn');
      }
      const anthropicId = anthropicIdFor(modelId);
      const apiKey = input.config.anthropicApiKey;
      if (!anthropicId || !apiKey) throw new Error('the direct Claude call needs a mapped model and a key');
      const provider = createClaudeProvider({
        apiKey,
        baseUrl: input.config.anthropicBaseUrl ?? null,
        ...(start.fetch ? { fetch: start.fetch } : {}),
      });
      claude = startClaudeCitationStream({
        provider,
        aliasMap,
        system: start.system,
        history: start.history,
        question: start.question,
        anthropicId,
        reasoning: start.reasoning,
        ...(typeof start.outputCap === 'number' ? { outputCap: start.outputCap } : {}),
        abortSignal: start.abortSignal,
        onError: start.onError,
        ...(start.model ? { model: start.model } : {}),
        ...(recheck || (start.extraTransforms && start.extraTransforms.length > 0)
          ? { extraTransforms: [...(recheck ? [finishGateTransform(settleAccess)] : []), ...(start.extraTransforms ?? [])] }
          : {}),
      });
      return claude;
    },
    fallback(reason) {
      if (strategy !== 'claude-citations' || !aliasMap) return;
      fallbackReason = reason;
      strategy = 'chunk-alias';
      claude = null;
      failed = false;
      finished = null;
      full = [];
      answer = '';
      truncated = 0;
      parser = createMarkerParser({ aliases: aliasMap.aliases });
    },
    stripHistory(messages) {
      if (!strategy) return messages;
      return messages.map((message) =>
        message.role === 'assistant' ? { ...message, content: stripContent(message.content) } : message,
      );
    },
    remindQuestion(messages) {
      if (strategy !== 'chunk-alias' && strategy !== 'claude-citations') return messages;
      const last = messages.at(-1);
      if (!last || last.role !== 'user') return messages;
      const reminder = `${citationInstructionFor(input.language, input.textsSource, perSentence)}\n\n`;
      let content: unknown = last.content;
      if (typeof content === 'string') {
        content = `${reminder}${content}`;
      } else if (Array.isArray(content)) {
        const index = content.findIndex(
          (part) => part && typeof part === 'object' && (part as { type?: unknown }).type === 'text' && typeof (part as { text?: unknown }).text === 'string',
        );
        content = index === -1
          ? [{ type: 'text', text: reminder.trimEnd() }, ...content]
          : content.map((part, i) => (i === index ? { ...part, text: `${reminder}${(part as { text: string }).text}` } : part));
      } else {
        return messages;
      }
      return [...messages.slice(0, -1), { ...last, content }];
    },
    transforms() {
      if (strategy !== 'chunk-alias' || !parser) return [];
      const active = parser;
      return [
        ...(recheck ? [finishGateTransform(settleAccess)] : []),
        aliasParserTransform({
          feed(textId, delta) {
            answer += delta;
            if (!failed) active.feed(textId, delta);
          },
          end(textId) {
            if (!failed) active.end(textId);
          },
          finish() {
            finalize();
          },
          fail,
        }),
      ];
    },
    async ingestFullText(text) {
      if (strategy !== 'chunk-alias' || !parser || finished) return;
      answer += text;
      if (!failed) {
        try {
          parser.feed('full', text);
          parser.end('full');
        } catch {
          fail('parser_error');
        }
      }
      finalize();
      if (recheck) await settleAccess();
    },
    finishMetadata() {
      if (!strategy) return {};
      const result = accessFiltered(finalize() ?? { citations: [], invalidCitations: 0 });
      return {
        citations: result.citations,
        citationStrategy: strategy,
        invalidCitations: result.invalidCitations,
        ...(result.dropped.length > 0 ? { accessViolations: result.dropped.length } : {}),
      };
    },
    fullRecords() {
      if (!strategy) return null;
      const result = finalize() ?? { citations: [], invalidCitations: 0 };
      if (result.citations.length === 0) return { citations: [], invalidCitations: result.invalidCitations };
      return { citations: accessFiltered({ citations: full, invalidCitations: result.invalidCitations }).citations, invalidCitations: result.invalidCitations };
    },
    answerText() {
      return answer;
    },
    aliases() {
      return strategy && aliasMap ? aliasMap.aliases : new Set<string>();
    },
    truncatedMarkers() {
      if (!strategy || strategy !== 'chunk-alias') return 0;
      finalize();
      return truncated;
    },
    settleAccessCheck() {
      return settleAccess();
    },
    accessCheck() {
      if (!recheck || !strategy) return null;
      const dropped = accessFiltered(finalize() ?? { citations: [], invalidCitations: 0 }).dropped;
      return {
        violations: dropped.length,
        failed: accessState !== 'done',
        chunkIds: [...new Set(dropped.flatMap((record) => record.chunkIds))],
        documentIds: [...new Set(dropped.map((record) => record.documentId))],
      };
    },
  };
}
