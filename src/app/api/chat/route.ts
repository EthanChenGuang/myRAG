import { asSchema, generateText, streamText, tool, type ToolSet, convertToModelMessages, createUIMessageStream, createUIMessageStreamResponse, UIMessage, stepCountIs } from 'ai';
import { guardEmptyReply, type EmptyReplyInfo } from '@/lib/chat/empty-reply';
import { buildCtaInstruction } from '@/lib/chat/cta-instruction';
import { buildFormattingInstruction, resolveAnswerStyle } from '@/lib/chat/answer-style';
import { appendHistoryNotEvidence, historyNotEvidenceEnabled } from '@/lib/chat/history-not-evidence';
import { getMaxTokensForModel } from '@/lib/chat/model-output-limit';
import { AUTO_MODEL_ID } from '@/lib/chat/auto-model';
import { z } from 'zod/v3';
// Use the dedicated OpenRouter provider
import { createOpenRouter } from '@openrouter/ai-sdk-provider';
import { getSupabaseAdmin } from '@/lib/supabase';
import { env, getAppName } from '@/lib/env';
import { formatErrorSSE } from '@/lib/error-stream';
// Remove direct OpenRouter client import if using AI SDK provider
// import { getOpenRouterClient } from '@/lib/openrouter';
import { ContentPart, APIMessage, ExtendedMessage, fromAPIMessages, toMessage } from '@/types/chat';
import { ReasoningConfig, REASONING_MODELS } from '@/lib/types';
import {
  CLAUDE_FIRST_TOKEN_TIMEOUT_MS,
  buildHistoryWindow,
  createCitationSession,
  buildAliasMap,
  buildCalculateTool,
  calcBlocksFromRetrieval,
  calcFallbackLanguages,
  calcReviewIds,
  calcToolSources,
  CALCULATE_TOOL_NAME,
  createCalcTraceHolder,
  createCalcCheckSink,
  type CalcCheckSink,
  createCitationLabeler,
  isServerCalculateTool,
  mayOfferCalc,
  modelBlocksTools,
  shouldOfferCalcTool,
  turnCanUseTools,
  createEnhancedRAGPrompt,
  answerStructureFor,
  answerStructureStage,
  decomposedAnswerEffective,
  decomposedAnswerFor,
  type DecomposedAnswerInput,
  isOutOfScopeResult,
  scopeGateNoticeFor,
  type ScopeNotice,
  answerLanguageOptions,
  appendAnswerLanguage,
  errorStatusOf,
  firstTokenGate,
  createTraceCollector,
  awaitPreGenerationDelay,
  traceCacheState,
  withFirstTextDelta,
  detectLanguage,
  finishTrace,
  isSmallTalkResult,
  isQueryLayerEnabled,
  isV2Pipeline,
  queryTurnInputs,
  ragTurnMetadataFromPlan,
  answerFinishFields,
  answerTraceFields,
  CLAUDE_MAX_OUTPUT_TOKENS,
  createAnswerTurn,
  parseBodyChannel,
  emptyReplyText,
  kbUnavailableLanguage,
  kbUnavailableText,
  noInformationLanguage,
  noInformationText,
  legacyRefusalLanguage,
  refusalTextTurn,
  readAnswerConfig,
  identifierSuggestionMessage,
  IDENTIFIER_NOT_FOUND,
  mintAnswerId,
  cacheSourcesFromResult,
  sourceDocumentFields,
  createSourcePageLookup,
  hashSystemPromptTemplate,
  isCacheHitResult,
  isSemanticCacheActive,
  scheduleCacheStore,
  streamCachedAnswer,
  parseRetrievalFilters,
  requestsCurrentVersions,
  resolveScopesFilter,
  ScopeFilterError,
  AttributeFilterError,
  checkExplicitAttributeFilter,
  readFeedbackLoopConfig,
  readGenerationConfig,
  repairOwnerMembership,
  resolveTenantScope,
  accessGroupsEnabled,
  createCitationRecheck,
  accessSetsFor,
  cachedSourceDocumentIds,
  scheduleSecurityEvent,
  bodyNamesAccessGroups,
  resolveAccessScope,
  runRetrieval,
  scheduleAnswerFinish,
  scheduleCalcReviewEnqueue,
  scopeKey,
  shouldPersistAnswer,
  type LogContext,
  type LogOutcomeValue,
  type RetrievalFilterInput,
  type RetrievalResult,
  type TenantScope,
  type TraceCollector,
  type CitationLabeler,
  type ClaudeTurnFacts,
  assertQuestionLast,
  entityRefusalModel,
  currentContextTokenBudget,
  finalizePromptBudget,
  fixedText,
  modelContextLength,
  modelFamily,
  planPromptBudget,
  prepareRefine,
  narrowToFirstBatch,
  promptBudgetConfig,
  runRefine,
  swapDocuments,
  type BudgetMessage,
  type FinalizeResult,
  type PreparedRefine,
  type PromptBudgetPlan,
  type PromptBudgetTrace,
  type RefineOutcome,
  type RefineRequest,
  countTokens,
  currentModelRoutingConfig,
  effectiveQueryParams,
  initialModelRoute,
  resolveRequestedModel,
  routeModel,
  type ModelRouteTrace,
} from '@/lib/rag';
import type { AnswerChecks } from '@/lib/rag-eval/contracts.generated';
// Import URL extraction utilities
import { formatURLsForContext, type ExtractedURL } from '@/lib/url-extractor';
import type { JSONValue } from '@ai-sdk/provider';
import { createDocumentReferenceTool } from '@/lib/chat/document-reference-tool';
import { REFERENCE_NOTICE, TOOL_RESULT_NOTICE, TOOL_RESULT_SENTENCE, readSecurityConfig, escapeToolOutput, scanToolOutput, type ToolResultGuardMode } from '@/lib/rag';
import { extractTemporaryDocuments, withTemporaryDocuments, TEMPORARY_DOCUMENT_MAX_CHARS } from '@/lib/rag';
// Keep custom tool definitions if needed

import { ReadableStream } from 'stream/web';
// Import MCP integration
// import { enhanceModelWithMcpTools } from '@/lib/mcp/ai-sdk-integration';
import { NextRequest, NextResponse } from 'next/server';
import { withValidation } from '@/lib/api-middleware';
import { openai, createOpenAI } from '@ai-sdk/openai';
// Import performance optimizations
import { classifyQuery, shouldSkipMcp } from '@/lib/query-classifier';
import { getCachedTools, setCachedTools, getCachedConnection, setCachedConnection } from '@/lib/mcp-cache';
// Import UniversalMcpClient for YOLO mode execution
import { UniversalMcpClient } from '@/lib/mcp/universal-client';
import { callerScopeKey, resolveMcpAdminUserId, writeImageContext } from '@/lib/mcp/caller-scope';
import { ToolExecutionStateService } from '@/lib/tool-execution-state';
import { SystemPromptManager, SystemPromptTemplate } from '@/lib/system-prompt-manager';
import { Language } from '@/translations';
import { isMultiTenant } from '@/lib/deployment-mode';
import { writeCustomChunk, buildDocumentSources } from '@/lib/ui-stream-chunks';
import { usedDocumentIdsMetadata } from '@/lib/chat-share-access';
import { chatTextDebugEnabled } from '@/lib/chat/debug-log';
import { withFirstTokenTiming } from '@/lib/chat/first-token-timer';
import { handleKeepWarm, postOnlyOptions } from '@/lib/chat/keep-warm';

// Use Node.js runtime instead of Edge
export const runtime = 'nodejs';

// RAG_KEEP_WARM: a scheduled GET (or HEAD) with the secret keeps this function warm; otherwise it answers 405 as before
export async function GET(req: Request) {
  return handleKeepWarm(req);
}

export function OPTIONS() {
  return postOnlyOptions();
}

interface StepToolCall {
  toolCallId: string;
  toolName: string;
  input?: unknown;
}

// Tool results that are evidence the answer may rely on; anything else (MCP) skips groundedness
const ANSWER_EVIDENCE_TOOLS = new Set(['webSearch', 'useDocument', CALCULATE_TOOL_NAME]);

// Phase 5.2.1 D-65: RAG_CALC_TOOL, read from the one answer-config reader once plan 05.2.1-02 adds the field; false before
function calcToolSwitchOn(config: object): boolean {
  return (config as { readonly calcTool?: unknown }).calcTool === true;
}

const EMAIL_TOOL_PREFERENCE = '\n\nIMPORTANT: When user says "send an email", use gmail_send_email tool, NOT gmail_create_draft.';
const WEB_SEARCH_TOOL_DESCRIPTION =
  'Search the web for up-to-date information. Use this when you need current information about events, news, or facts that may have occurred after your training data.';
const webSearchInputSchema = z.object({
  query: z.string().min(1).max(100).describe('The search query to find information on the web'),
});
const PROMPT_BUDGET_EXCEEDED = 'prompt_budget_exceeded';

// Phase 5.2.1 D-80: the tool schemas as the model receives them (name, description, JSON schema), counted on their JSON
async function toolSchemaParts(tools: Record<string, any> | undefined): Promise<unknown[]> {
  return Promise.all(
    Object.entries(tools ?? {}).map(async ([name, definition]) => {
      let parameters: unknown = null;
      try {
        const schema = definition?.inputSchema ?? definition?.parameters;
        parameters = schema ? await Promise.resolve(asSchema(schema).jsonSchema) : null;
      } catch {
        parameters = null;
      }
      return { name, description: typeof definition?.description === 'string' ? definition.description : '', parameters };
    }),
  );
}

// D-84: the in-band error with the registry text only; the code travels in a header, never prompt sizes or text
function promptBudgetExceededResponse(language: string): Response {
  return new Response(formatErrorSSE(fixedText('notices.prompt_too_long', language)), {
    status: 200,
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
      'X-RAG-Error': PROMPT_BUDGET_EXCEEDED,
    },
  });
}

const BUDGET_NOTE_ID = 'system-condensed-history';
const CONTEXT_COMPRESSION_PLUGIN = 'context-compression';

interface BudgetHistoryShape {
  keptHistory: readonly unknown[];
  standaloneNote: string | null;
}

// D-82: the conversation sent to the model; the kept turns are a suffix of the history, so they map by count. Off: all of it
function budgetModelHistory<T>(converted: T[], budget: BudgetHistoryShape | null): T[] {
  if (!budget) return converted;
  return converted.slice(Math.max(0, converted.length - 1 - budget.keptHistory.length));
}

function budgetNoteMessages(budget: BudgetHistoryShape | null): ExtendedMessage[] {
  return budget?.standaloneNote ? [{ id: BUDGET_NOTE_ID, role: 'system', content: budget.standaloneNote }] : [];
}

function uiMessageText(message: { parts?: ReadonlyArray<{ type?: string; text?: string }> }, textOnly = false): string {
  return (message.parts ?? [])
    .map((part) => (part.type === 'text' && typeof part.text === 'string' ? part.text : textOnly ? '' : JSON.stringify(part)))
    .filter((text) => text.length > 0)
    .join('\n');
}

// D-86: the part of the trace stored in rag_answer_records.checks.prompt_budget
function promptBudgetSummary(trace: PromptBudgetTrace): NonNullable<AnswerChecks['prompt_budget']> {
  return {
    parts: trace.parts,
    window: trace.window,
    dropped_documents: trace.dropped_documents,
    dropped_history_turns: trace.dropped_history_turns,
    near_limit: trace.near_limit,
    status: trace.status,
  };
}

// D-85, D-86: how a turn with RAG_CONTEXT_OVERFLOW=refine was answered; fixed words and the number of model calls only
type OverflowResult = 'refine' | 'fallback_truncate' | 'single_batch' | 'not_eligible';
interface OverflowRecord {
  result: OverflowResult;
  calls: number;
}

// D-86: the prompt_budget span; part sizes, window and decisions as counts and fixed words, never text
function recordPromptBudgetSpan(collector: TraceCollector | null | undefined, trace: PromptBudgetTrace, overflow?: OverflowRecord): void {
  if (!collector) return;
  const at = collector.now();
  collector.record({
    name: 'prompt_budget',
    status: trace.status === 'ok' ? 'ok' : 'error',
    startedAt: at,
    endedAt: at,
    counts: {
      ...Object.fromEntries(Object.entries(trace.parts).map(([part, tokens]) => [`prompt_tokens_${part}`, tokens])),
      window: trace.window,
      estimated_raw_total: trace.estimated_raw_total,
      dropped_documents: trace.dropped_documents,
      dropped_history_turns: trace.dropped_history_turns,
      ...(overflow ? { overflow_calls: overflow.calls } : {}),
    },
    attributes: {
      window_source: trace.window_source,
      context_length_unknown: trace.context_length_unknown,
      estimator: trace.estimator.encoding,
      estimator_family: trace.estimator.family ?? 'none',
      factor: trace.estimator.factor,
      factor_source: trace.estimator.factor_source,
      near_limit: trace.near_limit,
      overflow_mode: overflow ? (overflow.result === 'refine' ? 'refine' : 'truncate') : trace.overflow_mode,
      standalone_kept: trace.standalone_kept,
      status: trace.status,
      ...(overflow ? { overflow_result: overflow.result } : {}),
    },
  });
}

function messageContentText(content: unknown): string {
  if (typeof content === 'string') return content;
  return content === undefined || content === null ? '' : JSON.stringify(content);
}

interface StepToolResult {
  type: string;
  toolCallId?: string;
  toolName?: string;
  output?: unknown;
  [key: string]: unknown;
}

const describeArgs = (input: unknown): { keys: string[]; bytes: number } => ({
  keys: input && typeof input === 'object' ? Object.keys(input) : [],
  bytes: input === undefined ? 0 : JSON.stringify(input)?.length ?? 0
});

// Define document reference tool for function calling using the 'tool' helper
/** D-10/A-7: only the model's copy of a tool result is escaped; execute and its raw output stay unchanged. */
function withToolResultGuard(
  definition: Record<string, any>,
  toolName: string,
  guard: ToolResultGuardMode,
  onFlag: (toolName: string, ruleIds: string[]) => void,
): Record<string, any> {
  if (guard === 'off') return definition;
  return {
    ...definition,
    toModelOutput: ({ output }: { output: unknown }) => {
      if (guard === 'tag_and_flag') {
        let ruleIds: string[] = [];
        try {
          ruleIds = scanToolOutput(output);
        } catch {
          console.warn('[RAG Security] Tool result rules failed; the result is passed on escaped', { tool: toolName });
        }
        if (ruleIds.length > 0) onFlag(toolName, ruleIds);
      }
      return { type: 'json' as const, value: (escapeToolOutput(output) ?? null) as JSONValue };
    },
  };
}

/** D-10: tool results are data; the sentence joins the reference notice when the context is tagged. */
/** A refusal's start metadata with the turn's rag field added; null when neither is present, so the stream is unchanged. */
function withRagTurn(metadata: Record<string, unknown> | null, ragField: { rag?: unknown }): Record<string, unknown> | null {
  if (!ragField.rag) return metadata;
  return { ...(metadata ?? {}), ...ragField };
}

function withToolResultNotice(prompt: string): string {
  const tagged = `${REFERENCE_NOTICE}\n<documents>`;
  if (prompt.includes(tagged)) return prompt.replace(tagged, () => `${REFERENCE_NOTICE}\n${TOOL_RESULT_SENTENCE}\n<documents>`);
  return `${prompt}\n\n${TOOL_RESULT_NOTICE}`;
}

/** D-26: the citation access recheck of this request's scope; a scope the check cannot read fails closed, so every citation is dropped. */
function citationRecheckFor(scope: TenantScope | null) {
  if (!scope) return undefined;
  try {
    return createCitationRecheck(scope);
  } catch {
    return async (): Promise<ReadonlySet<string>> => {
      throw new Error('[RAG Access] citation recheck unavailable');
    };
  }
}

// Legacy document URL mapping - hardcoded URLs for specific documents
// Database metadata (external_url) takes precedence over these mappings
const DOCUMENT_URL_MAP: Record<string, string> = {
  // Add specific document mappings here
  // Example: "Filename.pdf": "https://example.com/source-page"
};


// At the top of the file
console.log('API ROUTE: Chat route module loaded');
console.log('API ROUTE: Environment check -', {
  OPENROUTER_API_KEY_STATUS: env.OPENROUTER_API_KEY ? 'Present' : 'Missing',
  OPENROUTER_API_KEY_LENGTH: env.OPENROUTER_API_KEY ? env.OPENROUTER_API_KEY.length : 0,
});

// Initialize AI providers based on configuration
// Client capabilities are advisory: an invalid value counts as absent, never a 400
const ChatCapabilitiesSchema = z.object({ citations: z.boolean().optional() }).passthrough();

const AI_PROVIDER = env.NEXT_PUBLIC_AI_PROVIDER as 'openai' | 'openrouter' | 'groq';

// Identify if the current provider supports tool calling
// Groq currently has limited or no tool calling support in the Vercel AI SDK integration
// OpenRouter support varies by model
const SUPPORTS_TOOLS = AI_PROVIDER === 'openai' || AI_PROVIDER === 'openrouter' || AI_PROVIDER === 'groq'; // Enable tools for OpenAI, OpenRouter, and Groq

// Initialize the OpenRouter provider
const resolvedSiteUrl =
  env.NEXT_PUBLIC_SITE_URL ||
  (process.env.NEXT_PUBLIC_SITE_URL as string) ||
  (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : 'http://localhost:3000');

const openrouterProvider = createOpenRouter({
  apiKey: env.OPENROUTER_API_KEY || '', // Ensure it's not undefined
  baseURL: 'https://openrouter.ai/api/v1',
  headers: {
    'HTTP-Referer': resolvedSiteUrl,
    'X-Title': getAppName(),
  },
});

// Log provider initialization to verify it was created correctly
console.log('API ROUTE: AI Provider configured:', AI_PROVIDER);
console.log('API ROUTE: OpenRouter provider initialized:', !!openrouterProvider);
console.log('API ROUTE: OpenAI provider available:', !!openai);

// Helper function to parse OpenRouter-specific errors
function parseOpenRouterError(error: any): { code?: number; message?: string; details?: any } {
  try {
    // Check for common error properties
    if (error.statusCode || error.status) {
      return {
        code: error.statusCode || error.status,
        message: error.message,
        details: error.responseBody || error.body
      };
    }

    // Try to parse error message if it contains JSON
    if (error.message?.includes('"error"')) {
      // Extract JSON from error message
      const jsonMatch = error.message.match(/\{.*\}/s);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        return {
          code: parsed.error?.code || parsed.status || parsed.statusCode,
          message: parsed.error?.message || parsed.message,
          details: parsed
        };
      }
    }

    // Check for status codes in the error object itself
    if (error.status || error.statusCode || error.code) {
      return {
        code: error.status || error.statusCode || error.code,
        message: error.message || error.toString(),
        details: error
      };
    }

    // Fallback to basic error info
    return {
      message: error.message || error.toString() || 'Unknown error',
      details: error
    };
  } catch (parseError) {
    console.error('API ROUTE: Error parsing OpenRouter error:', parseError);
    return {
      message: error?.message || 'Failed to parse error',
      details: error
    };
  }
}

// Map provider/API errors (credits, rate limits, auth) to clear user-facing
// messages. Returns null when the error is not a recognizable provider error
// (e.g. a genuine tool execution failure), so callers can fall back.
function friendlyProviderErrorMessage(error: any): string | null {
  const parsed = parseOpenRouterError(error);
  const msg = (parsed.message || error?.message || '').toString();
  const code = parsed.code;

  if (code === 402 || /requires more credits|insufficient.*credit|fewer max_tokens|can only afford/i.test(msg)) {
    return 'Not enough OpenRouter credits for this request. Add credits at https://openrouter.ai/settings/credits, shorten the response, or switch to a free model.';
  }
  if (code === 429 || /rate limit/i.test(msg)) {
    return 'Rate limit exceeded. Please wait a moment and try again.';
  }
  if (code === 401 || /unauthorized|invalid api key|no auth credentials/i.test(msg)) {
    return 'AI provider authentication failed. Please check the OpenRouter API key configuration.';
  }
  if (code === 403) {
    return 'Access denied by the AI provider. Check that your API key has access to the selected model.';
  }
  return null;
}

// Helper function to prepare reasoning configuration based on model capabilities
function prepareReasoningConfig(modelId: string, userReasoningConfig?: ReasoningConfig): any {
  // Check if reasoning is enabled globally
  const reasoningEnabled = env.NEXT_PUBLIC_REASONING_ENABLED === 'true';
  if (!reasoningEnabled || userReasoningConfig?.enabled === false) {
    return undefined;
  }

  // Get model capability from static map first
  let modelCapability = REASONING_MODELS[modelId];

  // If not found in static map, try pattern matching as fallback
  if (!modelCapability) {
    const lowerModelId = modelId.toLowerCase();

    // Check for known reasoning model patterns
    if (lowerModelId.includes('o1') || lowerModelId.includes('o3') || lowerModelId.includes('o4') || lowerModelId.includes('gpt-5')) {
      modelCapability = { supported: true, method: 'effort', defaultEffort: lowerModelId.includes('mini') ? 'medium' : 'high' };
    } else if (
      lowerModelId.includes('claude-3.7') ||
      lowerModelId.includes('claude-3.8') ||
      lowerModelId.includes('claude-sonnet-4') ||
      lowerModelId.includes('claude-sonnet-4.5') ||
      lowerModelId.includes('claude-opus-4.1')
    ) {
      modelCapability = { supported: true, method: 'max_tokens', maxTokensLimit: 32000, minTokens: 1000 };
    } else if (lowerModelId.includes('deepseek-r1') || lowerModelId.includes('deepseek/deepseek-r1')) {
      modelCapability = { supported: true, method: 'both', defaultEffort: 'medium', maxTokensLimit: 16000 };
    } else if (lowerModelId.includes('gemini') && lowerModelId.includes('thinking')) {
      modelCapability = { supported: true, method: 'max_tokens', maxTokensLimit: 20000, minTokens: 1000 };
    } else {
      modelCapability = REASONING_MODELS.default;
    }
  }

  if (!modelCapability.supported) {
    console.log(`API ROUTE: Model ${modelId} does not support reasoning`);
    return undefined;
  }

  // Prepare reasoning configuration - return DIRECT object for OpenRouter API
  const reasoningConfig: any = {};

  // CRITICAL: For models that support 'both', we must send ONLY ONE parameter (effort OR max_tokens)
  if (modelCapability.method === 'both') {
    // Models with 'both' support EITHER effort OR max_tokens, not simultaneously
    // CRITICAL: Only enable reasoning if user explicitly requested it
    if (!userReasoningConfig?.enabled && !userReasoningConfig?.effort && !userReasoningConfig?.maxOutputTokens && !userReasoningConfig?.max_tokens) {
      console.log(`API ROUTE: User didn't enable reasoning for ${modelId}, skipping`);
      return undefined;
    }

    // Prioritize user's explicit choice
    if (userReasoningConfig?.effort) {
      // User explicitly specified effort
      reasoningConfig.effort = userReasoningConfig.effort;
      console.log(`API ROUTE: Using effort for ${modelId} (user specified):`, userReasoningConfig.effort);
    } else if (userReasoningConfig?.maxOutputTokens || userReasoningConfig?.max_tokens) {
      // User explicitly specified max_tokens
      const maxTokens = userReasoningConfig.maxOutputTokens || userReasoningConfig.max_tokens;
      const modelLimit = modelCapability.maxTokensLimit || 32000;
      const minTokens = modelCapability.minTokens || 1000;

      reasoningConfig.max_tokens = Math.min(Math.max(maxTokens ?? 0, minTokens), modelLimit);
      console.log(`API ROUTE: Using max_tokens for ${modelId} (user specified):`, reasoningConfig.max_tokens);
    } else if (userReasoningConfig?.enabled) {
      // User enabled reasoning but didn't specify method, default to effort for DeepSeek models
      reasoningConfig.effort = modelCapability.defaultEffort ||
        env.NEXT_PUBLIC_DEFAULT_REASONING_EFFORT ||
        'medium';
      console.log(`API ROUTE: Using default effort for ${modelId}:`, reasoningConfig.effort);
    }
  } else if (modelCapability.method === 'effort') {
    // Model only supports effort (OpenAI o-series)
    // CRITICAL: Only enable reasoning if user explicitly requested it
    if (!userReasoningConfig?.enabled && !userReasoningConfig?.effort) {
      console.log(`API ROUTE: User didn't enable reasoning for ${modelId}, skipping`);
      return undefined;
    }

    reasoningConfig.effort = userReasoningConfig?.effort ||
      modelCapability.defaultEffort ||
      env.NEXT_PUBLIC_DEFAULT_REASONING_EFFORT ||
      'medium';
    console.log(`API ROUTE: Using effort for OpenAI model ${modelId}:`, reasoningConfig.effort);
  } else if (modelCapability.method === 'max_tokens') {
    // Model only supports max_tokens (Anthropic, Gemini)
    // CRITICAL: Only enable reasoning if user explicitly requested it
    if (!userReasoningConfig?.enabled && !userReasoningConfig?.maxOutputTokens && !userReasoningConfig?.max_tokens) {
      console.log(`API ROUTE: User didn't enable reasoning for ${modelId}, skipping`);
      return undefined;
    }

    const maxTokens = userReasoningConfig?.maxOutputTokens ||
      userReasoningConfig?.max_tokens ||
      parseInt(env.NEXT_PUBLIC_MAX_REASONING_TOKENS || '8000');

    const modelLimit = modelCapability.maxTokensLimit || 32000;
    const minTokens = modelCapability.minTokens || 1000;

    reasoningConfig.max_tokens = Math.min(Math.max(maxTokens, minTokens), modelLimit);
    console.log(`API ROUTE: Using max_tokens for Anthropic/Gemini model ${modelId}:`, reasoningConfig.max_tokens);
  }

  // Always enable reasoning (OpenRouter API expects this)
  reasoningConfig.enabled = true;

  // Add exclude flag if specified
  if (userReasoningConfig?.exclude) {
    reasoningConfig.exclude = true;
    console.log(`API ROUTE: Excluding reasoning tokens from response for ${modelId}`);
  }

  console.log(`API ROUTE: Final OpenRouter-compatible reasoning config for ${modelId}:`, reasoningConfig);
  return reasoningConfig;
}

// Test AI provider connection based on configuration
async function testOpenRouterConnection(): Promise<{ valid: boolean; reason: string; message: string }> {
  console.log(`API ROUTE: Testing ${AI_PROVIDER} connection...`);

  if (AI_PROVIDER === 'openai') {
    // Test OpenAI connection
    if (!env.OPENAI_API_KEY) {
      console.error('API ROUTE: Cannot test OpenAI connection: API key is missing');
      return {
        valid: false,
        reason: 'MISSING_KEY',
        message: 'OpenAI API key is missing'
      };
    }

    console.log(`API ROUTE: OpenAI API key found, length: ${env.OPENAI_API_KEY.length}`);
    return {
      valid: true,
      reason: 'VALID',
      message: 'OpenAI API key is valid'
    };
  } else if (AI_PROVIDER === 'groq') {
    // Test Groq connection
    if (!env.GROQ_API_KEY) {
      console.error('API ROUTE: Cannot test Groq connection: API key is missing');
      return {
        valid: false,
        reason: 'MISSING_KEY',
        message: 'Groq API key is missing'
      };
    }
    return {
      valid: true,
      reason: 'VALID',
      message: 'Groq API key is valid'
    };
  } else {
    // Test OpenRouter connection
    try {
      if (!env.OPENROUTER_API_KEY) {
        console.error('API ROUTE: Cannot test OpenRouter connection: API key is missing');
        return {
          valid: false,
          reason: 'MISSING_KEY',
          message: 'OpenRouter API key is missing'
        };
      }

      console.log(`API ROUTE: API key found, length: ${env.OPENROUTER_API_KEY.length}`);

      // First, check the API key format
      const apiKeyPattern = /^sk-or-[a-zA-Z0-9-]{24,}$/;
      const isValidFormat = apiKeyPattern.test(env.OPENROUTER_API_KEY);

      if (!isValidFormat) {
        console.error('API ROUTE: OpenRouter API key has invalid format:', { length: env.OPENROUTER_API_KEY.length });
        return {
          valid: false,
          reason: 'INVALID_FORMAT',
          message: 'OpenRouter API key has invalid format (should start with sk-or-).'
        };
      }

      console.log('API ROUTE: OpenRouter API key format is valid');

      // We won't make an actual test request here to avoid extra costs
      // In a production environment, you might want to make a lightweight request
      // to verify the API key works properly
      return {
        valid: true,
        reason: 'VALID',
        message: 'OpenRouter API key format is valid'
      };

    } catch (error: any) {
      console.error('API ROUTE: Error processing request:', error);
      return {
        valid: false,
        reason: 'TEST_ERROR',
        message: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }
}

// Run the test on module load
testOpenRouterConnection().then(result => {
  console.log('OpenRouter connection test result:', result);
});

// Check if web search is enabled at the application level
const isWebSearchEnabled = env.NEXT_PUBLIC_WEB_SEARCH_ENABLED === 'true';

// Check if MCP endpoint is enabled - using env object
const mcpZapierEndpoint = env.MCP_ZAPIER_ENDPOINT;
// Allow selection based on request
let mcpEndpointToUse: string | null = null;
const isMcpEnabled = !!mcpZapierEndpoint;

// Log which MCP endpoints are available
console.log('API ROUTE: MCP Endpoints Available:', {
  zapier: !!mcpZapierEndpoint
});

// Define the chunk type
interface Chunk {
  content: string;
  document_id: string;
  similarity: number;
}

// Define message content types
interface TextContent {
  type: 'text';
  text: string;
}

interface ImageContent {
  type: 'image_url';
  image_url: {
    url: string;
  };
}

interface DocumentContent {
  type: 'document';
  document: {
    id: string;
    name: string;
    text: string;
    chunks?: Array<{ content: string }>;
  };
}

type MessageContent = TextContent | ImageContent | DocumentContent;

interface StreamChunk {
  choices: {
    delta: {
      content?: string;
    };
  }[];
}

// Add these interfaces at the top of the file
interface DocumentChunk {
  content: string;
  embedding: number[];
}

interface TemporaryDocument {
  id: string;
  name: string;
  text: string;
  type: 'pdf' | 'doc' | 'docx' | 'txt';
  chunks: DocumentChunk[];
}

interface ProcessedChunk {
  content: string;
  similarity: number;
  document_id: string;
}

// Add this interface to track used documents
interface UsedDocument {
  id: string;
  name: string;
  filename: string;
  created_at?: string;
  content_preview?: string;
  similarity?: number; // For semantic search results
  matched_chunk?: string; // The chunk that matched the query
  explicitly_referenced?: boolean; // Whether this document was explicitly referenced in the user query
  image_url?: string; // URL of the image if this is an image document
  external_url?: string; // External URL associated with the document
}

// Regex patterns to detect tool requests - removed conflicting stock and weather patterns



// Add safe normalization helper for query strings - handles various content types
const normalize = (input: unknown): string => {
  if (typeof input === 'string') {
    return input.toLowerCase();
  } else if (Array.isArray(input) && input.length > 0) {
    // For array messages, try to find text parts
    const textPart = input.find(part => part.type === 'text');
    return textPart && typeof textPart.text === 'string' ? textPart.text.toLowerCase() : '';
  }
  // Return empty string for null/undefined/objects we can't lowercase
  return '';
};

const TOOL_CALL_PART_TYPES = new Set(['tool_call', 'tool-call', 'tool_calls']);

/** True when the latest assistant turn carries a tool call, which may still await approval. */
const lastAssistantHasToolCall = (messages: APIMessage[]): boolean => {
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const message = messages[i];
    if (message.role !== 'assistant') continue;
    return Array.isArray(message.content) && message.content.some(part => TOOL_CALL_PART_TYPES.has(part.type));
  }
  return false;
};

const CLAUDE_STREAM_ERROR_TEXT = 'The answer was interrupted by an error. Please try again.';

const getLastUserText = (messages: APIMessage[]): string => {
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const message = messages[i];
    if (message.role !== 'user') continue;
    if (typeof message.content === 'string') return message.content;
    if (Array.isArray(message.content)) {
      const textPart = message.content.find(part => part.type === 'text');
      if (textPart && typeof textPart.text === 'string') return textPart.text;
    }
  }
  return '';
};



// Helper function to create a proper AI message for errors
function createErrorResponse(message: string) {
  // Emit the AI SDK v5 UI-message-stream SSE format the chat client parses.
  // (The legacy v4 wire format `3:"msg"` was unparseable here and surfaced as
  // an empty `{}` error event in the browser.)
  return new Response(formatErrorSSE(message), {
    status: 200,
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive'
    }
  });
}

// Add the missing extractSignificantPhrases function above the main route handler
function extractSignificantPhrases(text: string, minWords = 3, maxWords = 7): string[] {
  // Split text into words
  const words = text.split(/\s+/);
  const phrases: string[] = [];

  // Generate phrases of 3-7 consecutive words
  for (let i = 0; i <= words.length - minWords; i++) {
    for (let phraseLength = minWords; phraseLength <= Math.min(maxWords, words.length - i); phraseLength++) {
      const phrase = words.slice(i, i + phraseLength).join(' ');
      // Only include phrases with sufficient length (characters)
      if (phrase.length >= 12) {
        phrases.push(phrase);
      }
    }
  }

  // Limit to a reasonable number of phrases to avoid excessive matching
  return phrases.filter((p, i) => i % 3 === 0).slice(0, 150);
}

// --- Zod Schemas for known Zapier MCP Tools ---
const zapierGmailFindEmailSchema = {
  inputSchema: z.object({
    query: z.string().describe("Search query string for Gmail. Use standard Gmail search operators. Examples: 'from:elonmusk', 'subject:important meeting', 'is:unread label:work', 'after:2024/01/15 before:2024/01/20'. For 'last email', try 'in:inbox count:1' or specify sender/subject if known.")
  }),
  description: "Finds an email message in Gmail using a specific search query string. Allows using standard Gmail search operators.",
};

const zapierGmailCreateDraftSchema = {
  inputSchema: z.object({
    to: z.string().describe("Recipient email address(es), comma-separated if multiple."),
    subject: z.string().describe("The subject line of the email draft."),
    body: z.string().describe("The body content of the email draft. Use markdown for formatting if needed.")
  }),
  description: "Creates a draft email message in Gmail.",
};

const zapierGmailCreateDraftReplySchema = {
  inputSchema: z.object({
    thread_id: z.string().describe("The thread ID of the email to reply to. This should be extracted from a previously found email."),
    to: z.string().optional().describe("Recipient email address(es). Usually auto-populated from the original email."),
    subject: z.string().optional().describe("The subject line. Usually auto-generated as 'Re: [original subject]'."),
    body: z.string().describe("The body content of the reply email."),
    cc: z.string().optional().describe("CC recipients, comma-separated if multiple."),
    bcc: z.string().optional().describe("BCC recipients, comma-separated if multiple."),
    from: z.string().optional().describe("From email address. Usually uses your default Gmail address."),
    from_name: z.string().optional().describe("From name. Usually uses your default Gmail name."),
    signature: z.string().optional().describe("Whether to add your default signature (true/false).")
  }),
  description: "Creates a draft reply to an existing email thread. Requires thread_id from a previously found email.",
};
// --- End Zod Schemas ---

// Helper function to summarize Gmail find email results
const summarizeGmailFindEmail = (data: any): string => {
  try {
    const messages = Array.isArray(data) ? data : [data];
    const summaries: string[] = [];

    messages.forEach((msg: any, idx: number) => {
      let subject = '';
      let from = '';
      let date = '';
      let snippet = '';

      // Gmail messages may have payload.headers or top‑level headers
      const headers = msg?.payload?.headers || msg?.headers || [];
      if (Array.isArray(headers)) {
        headers.forEach((h: any) => {
          const name = (h?.name || '').toLowerCase();
          if (name === 'subject') subject = h?.value || subject;
          if (name === 'from') from = h?.value || from;
          if (name === 'date') date = h?.value || date;
        });
      }

      snippet = msg?.snippet || '';

      summaries.push(
        `• Email ${idx + 1}: "${subject || 'No Subject'}" from ${from || 'Unknown Sender'}${date ? ' on ' + date : ''}.${snippet ? ' Snippet: ' + snippet.slice(0, 120).replace(/\n/g, ' ') + '…' : ''
        }`
      );
    });

    return summaries.join('\n');
  } catch (err) {
    console.error('API ROUTE: Failed to summarize Gmail result:', err);
    return 'Email found, but could not extract a readable summary.';
  }
};

// Update the interface to include an optional result
interface ToolApprovalState {
  [toolCallId: string]: {
    approved: boolean;
    toolCall: any;
    ownerUserId?: string | null;
    result: any; // Add result field to store pre-fetched result
  };
}

// Initialize global state containers if not already present
if (typeof (globalThis as any).toolApprovalState === 'undefined') {
  console.log('API ROUTE: Initializing global toolApprovalState');
  (globalThis as any).toolApprovalState = {};
} else {
  console.log('API ROUTE: Global toolApprovalState already exists with keys:',
    Object.keys((globalThis as any).toolApprovalState).length);
}

if (typeof (globalThis as any).persistentMcpClient === 'undefined') {
  console.log('API ROUTE: Initializing global persistentMcpClient');
  (globalThis as any).persistentMcpClient = null;
} else {
  console.log('API ROUTE: Global persistentMcpClient already exists',
    (globalThis as any).persistentMcpClient ? '(initialized)' : '(null)');
}

// Use the global state containers when needed
const toolApprovalState: ToolApprovalState = (globalThis as any).toolApprovalState;
let persistentMcpClient: any = (globalThis as any).persistentMcpClient;

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

// Note: Tool-specific query detection removed - now using universal MCP tool routing

/**
 * Transform Google Calendar tool parameters to fix Zapier's counterintuitive time logic
 * 
 * Zapier Google Calendar Find Event parameters work as follows:
 * - start_time: LATEST timestamp (upper boundary) - events must END BEFORE this time
 * - end_time: EARLIEST timestamp (lower boundary) - events must START AFTER this time
 * 
 * This is the opposite of what users expect, so we need to transform the parameters.
 */
// 🔧 FIX 2: Helper function to extract image prompt from user query
function extractImagePromptFromQuery(query: string): any {
  // Extract image description from user query
  const match = query.match(/(?:image|picture|photo).*?(?:of|with)\s+(.+?)(?:\.|$|,|\.)/i);
  if (match) {
    return { input: match[1].trim() };
  }

  // Fallback: use entire query minus command words
  const cleaned = query.replace(/(?:use|mcp|tool|create|image|generate)/gi, '').trim();
  return { input: cleaned || 'generate an image' };
}

function transformCalendarParameters(toolName: string, params: any, userQuery: string): any {
  if (!toolName.includes('calendar') || !toolName.includes('find_event')) {
    return params; // Only transform calendar find event tools
  }

  console.log('API ROUTE: Transforming calendar parameters for:', toolName);
  console.log('API ROUTE: Original parameters:', params);
  console.log('API ROUTE: User query:', userQuery);

  const transformedParams = { ...params };
  const now = new Date();

  // Analyze the user query to determine the intended time range
  const queryLower = userQuery.toLowerCase();

  // Determine the time range based on user intent
  let timeRange = 'upcoming'; // default

  if (queryLower.includes('today') || queryLower.includes('this day')) {
    timeRange = 'today';
  } else if (queryLower.includes('tomorrow')) {
    timeRange = 'tomorrow';
  } else if (queryLower.includes('this week') || queryLower.includes('week')) {
    timeRange = 'this_week';
  } else if (queryLower.includes('next week')) {
    timeRange = 'next_week';
  } else if (queryLower.includes('this month') || queryLower.includes('month')) {
    timeRange = 'this_month';
  } else if (queryLower.includes('next') || queryLower.includes('upcoming') || queryLower.includes('future')) {
    timeRange = 'upcoming';
  } else if (queryLower.includes('past') || queryLower.includes('previous') || queryLower.includes('last')) {
    timeRange = 'past';
  }

  // Calculate the correct time boundaries based on Zapier's logic
  let startTimeBoundary: string; // This is the LATEST time (upper boundary)
  let endTimeBoundary: string;   // This is the EARLIEST time (lower boundary)

  switch (timeRange) {
    case 'today':
      // For today's events: start after beginning of today, end before end of today
      const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const todayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59);
      endTimeBoundary = todayStart.toISOString();
      startTimeBoundary = todayEnd.toISOString();
      break;

    case 'tomorrow':
      // For tomorrow's events
      const tomorrowStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
      const tomorrowEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 23, 59, 59);
      endTimeBoundary = tomorrowStart.toISOString();
      startTimeBoundary = tomorrowEnd.toISOString();
      break;

    case 'this_week':
      // For this week's events
      const weekStart = new Date(now);
      weekStart.setDate(now.getDate() - now.getDay()); // Start of week (Sunday)
      weekStart.setHours(0, 0, 0, 0);
      const weekEnd = new Date(weekStart);
      weekEnd.setDate(weekStart.getDate() + 6); // End of week (Saturday)
      weekEnd.setHours(23, 59, 59, 999);
      endTimeBoundary = weekStart.toISOString();
      startTimeBoundary = weekEnd.toISOString();
      break;

    case 'next_week':
      // For next week's events
      const nextWeekStart = new Date(now);
      nextWeekStart.setDate(now.getDate() - now.getDay() + 7); // Start of next week
      nextWeekStart.setHours(0, 0, 0, 0);
      const nextWeekEnd = new Date(nextWeekStart);
      nextWeekEnd.setDate(nextWeekStart.getDate() + 6);
      nextWeekEnd.setHours(23, 59, 59, 999);
      endTimeBoundary = nextWeekStart.toISOString();
      startTimeBoundary = nextWeekEnd.toISOString();
      break;

    case 'this_month':
      // For this month's events
      const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
      const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);
      endTimeBoundary = monthStart.toISOString();
      startTimeBoundary = monthEnd.toISOString();
      break;

    case 'past':
      // For past events: events that ended before now
      const pastStart = new Date(now.getFullYear() - 1, now.getMonth(), now.getDate()); // 1 year ago
      endTimeBoundary = pastStart.toISOString();
      startTimeBoundary = now.toISOString();
      break;

    case 'upcoming':
    default:
      // For upcoming events: start after now, end before 1 month from now
      const futureEnd = new Date(now);
      futureEnd.setMonth(now.getMonth() + 1); // 1 month from now
      endTimeBoundary = now.toISOString();
      startTimeBoundary = futureEnd.toISOString();
      break;
  }

  // Apply the transformed parameters
  transformedParams.end_time = endTimeBoundary;   // EARLIEST time (lower boundary)
  transformedParams.start_time = startTimeBoundary; // LATEST time (upper boundary)

  // Remove any conflicting parameters that might have been set incorrectly
  delete transformedParams.timeMin;
  delete transformedParams.timeMax;

  // Add instructions to help Zapier understand what we're looking for
  const timeRangeDescriptions = {
    'today': "today's events",
    'tomorrow': "tomorrow's events",
    'this_week': "this week's events",
    'next_week': "next week's events",
    'this_month': "this month's events",
    'past': "past events",
    'upcoming': "upcoming events"
  };

  // Define a type for the keys of timeRangeDescriptions
  type TimeRangeKey = keyof typeof timeRangeDescriptions;

  // Ensure timeRange is a valid key before accessing, or default
  const description = timeRangeDescriptions[timeRange as TimeRangeKey] || 'upcoming events';
  transformedParams.instructions = `Find ${description} in my Google Calendar`;

  console.log('API ROUTE: Transformed calendar parameters:', transformedParams);
  console.log('API ROUTE: Time range detected:', timeRange);
  console.log('API ROUTE: Boundary explanation: Events must START after', endTimeBoundary, 'and END before', startTimeBoundary);

  return transformedParams;
}

/**
 * Extract media URLs from conversation history for Google Drive uploads
 * Searches through recent messages to find generated media content parts
 * and extracts the actual URLs for upload
 */
function extractMediaFromConversation(toolName: string, params: any, messages: any[]): any {
  console.log('🎯 [MEDIA EXTRACTION] Starting extraction for tool:', toolName);
  console.log('🎯 [MEDIA EXTRACTION] Original params:', params);
  console.log('🎯 [MEDIA EXTRACTION] Messages count:', messages.length);

  // Only process Google Drive upload tools
  if (!toolName.includes('google_drive') && !toolName.includes('upload')) {
    return params;
  }

  // Create enhanced parameters
  const enhancedParams = { ...params };

  // Search through recent messages (last 10) to find both generated and attached media
  const recentMessages = messages.slice(-10).reverse(); // Most recent first

  for (const message of recentMessages) {
    // Check both assistant messages (for generated media) and user messages (for attached media)
    if (message.role !== 'assistant' && message.role !== 'user') continue;

    // Check if message has original content parts (preserved from custom types)
    const contentToCheck = (message as any)._originalContentParts || (message as any).content;

    console.log('🎯 [MEDIA EXTRACTION] Checking message:', {
      role: message.role,
      contentType: typeof contentToCheck,
      isArray: Array.isArray(contentToCheck),
      hasOriginalParts: !!(message as any)._originalContentParts,
      contentSample: typeof contentToCheck === 'string'
        ? contentToCheck.substring(0, 100)
        : Array.isArray(contentToCheck)
          ? `Array with ${contentToCheck.length} parts`
          : 'Other type',
      originalContent: (message as any)._originalContentParts ? JSON.stringify((message as any)._originalContentParts, null, 2) : 'none'
    });

    // Handle both string content and ContentPart arrays
    if (Array.isArray(contentToCheck)) {
      for (const part of contentToCheck as ContentPart[]) {
        console.log('🎯 [MEDIA EXTRACTION] Checking content part:', {
          type: part.type,
          hasGeneratedImages: !!part.generated_images,
          hasVideoUrl: !!part.video_url,
          hasModelUrl: !!part.model_url,
          fullPart: JSON.stringify(part, null, 2)
        });

        // Extract generated image URLs
        if (part.type === 'generated_image' && part.generated_images && part.generated_images.length > 0) {
          const imageUrl = part.generated_images[0]; // Use first image
          console.log('🎯 [MEDIA EXTRACTION] Found generated image URL:', imageUrl);

          enhancedParams.file_url = imageUrl;
          enhancedParams.filename = enhancedParams.filename || 'generated-image.png';

          // Extract prompt if available for better filename
          if (part.prompt) {
            const cleanPrompt = part.prompt.replace(/[^a-z0-9]/gi, '-').toLowerCase();
            const shortPrompt = cleanPrompt.substring(0, 30);
            enhancedParams.filename = `${shortPrompt}.png`;
          }

          console.log('🎯 [MEDIA EXTRACTION] Enhanced params with image:', enhancedParams);
          return enhancedParams; // Return immediately on first found media
        }

        // Extract attached image URLs from user messages
        if (part.type === 'image_url' && part.image_url && part.image_url.url) {
          const imageUrl = part.image_url.url;
          console.log('🎯 [MEDIA EXTRACTION] Found attached image URL (image_url type):', imageUrl);

          // For attached images, let the injection system handle the URL
          // Don't set file_url here, let the approval route inject it
          enhancedParams.filename = 'attached-image.png';

          console.log('🎯 [MEDIA EXTRACTION] Enhanced params for attached image:', enhancedParams);
          return enhancedParams;
        }

        // 🔧 FIX: Also check for attached images stored as generated_image type with isAttachedImage flag
        if (part.type === 'generated_image' && part.isAttachedImage && part.generated_images && part.generated_images.length > 0) {
          const imageUrl = part.generated_images[0];
          console.log('🎯 [MEDIA EXTRACTION] Found attached image URL (generated_image type with isAttachedImage flag):', imageUrl);

          // Set the file_url for attached images since they're already downloadable URLs
          enhancedParams.file_url = imageUrl;
          enhancedParams.filename = enhancedParams.filename || 'attached-image.png';

          console.log('🎯 [MEDIA EXTRACTION] Enhanced params for attached image (generated_image type):', enhancedParams);
          return enhancedParams;
        }

        // Extract video URLs
        if (part.type === 'generated_video') {
          let videoUrl = null;

          // Check both video_url and generated_videos array
          if (part.video_url) {
            videoUrl = part.video_url;
          } else if (part.generated_videos && part.generated_videos.length > 0) {
            videoUrl = part.generated_videos[0]; // Use first video
          }

          if (videoUrl) {
            console.log('🎯 [MEDIA EXTRACTION] Found generated video URL:', videoUrl);

            enhancedParams.file_url = videoUrl;
            enhancedParams.filename = enhancedParams.filename || 'generated-video.mp4';

            if (part.prompt) {
              const cleanPrompt = part.prompt.replace(/[^a-z0-9]/gi, '-').toLowerCase();
              const shortPrompt = cleanPrompt.substring(0, 30);
              enhancedParams.filename = `${shortPrompt}.mp4`;
            }

            console.log('🎯 [MEDIA EXTRACTION] Enhanced params with video:', enhancedParams);
            return enhancedParams;
          }
        }

        // Extract 3D model URLs
        if (part.type === 'generated_3d_model' && part.model_url) {
          const modelUrl = part.model_url;
          console.log('🎯 [MEDIA EXTRACTION] Found generated 3D model URL:', modelUrl);

          enhancedParams.file_url = modelUrl;
          enhancedParams.filename = enhancedParams.filename || 'generated-model.glb';

          if (part.prompt) {
            const cleanPrompt = part.prompt.replace(/[^a-z0-9]/gi, '-').toLowerCase();
            const shortPrompt = cleanPrompt.substring(0, 30);
            enhancedParams.filename = `${shortPrompt}.glb`;
          }

          console.log('🎯 [MEDIA EXTRACTION] Enhanced params with 3D model:', enhancedParams);
          return enhancedParams;
        }
      }
    }
  }

  console.log('🎯 [MEDIA EXTRACTION] No media found in recent messages');
  return params;
}

// Helper function to extract media URLs for Gmail attachments
function extractMediaForGmailAttachment(toolName: string, params: any, messages: any[]): any {
  console.log('📎 [GMAIL ATTACHMENT] Starting extraction for tool:', toolName);
  console.log('📎 [GMAIL ATTACHMENT] Original params:', params);

  // Only process Gmail tools
  if (!toolName.includes('gmail_')) {
    return params;
  }

  // Create enhanced parameters
  const enhancedParams = { ...params };

  // Check if user already provided an attachment URL
  const existingAttachment = params.attachments || params.attachment_url || params.file_url ||
    params.media_url || params.image_url ||
    params.video_url || params.attachment;

  if (existingAttachment) {
    console.log('📎 [GMAIL ATTACHMENT] Using provided attachment URL:', existingAttachment);
    enhancedParams.attachment_url = existingAttachment;
    return enhancedParams;
  }

  // Search through recent messages to find generated media
  const recentMessages = messages.slice(-10).reverse(); // Most recent first
  console.log('📎 [GMAIL ATTACHMENT] Searching through', recentMessages.length, 'recent messages');

  for (const message of recentMessages) {
    // Check both user and assistant messages for media content
    if (message.role !== 'assistant' && message.role !== 'user') continue;

    console.log('📎 [GMAIL ATTACHMENT] Checking message from', message.role);

    // Check if message has original content parts
    const contentToCheck = (message as any)._originalContentParts || (message as any).content;
    console.log('📎 [GMAIL ATTACHMENT] Content to check:', Array.isArray(contentToCheck) ? `Array with ${contentToCheck.length} items` : typeof contentToCheck);

    if (Array.isArray(contentToCheck)) {
      for (const part of contentToCheck as ContentPart[]) {
        console.log('📎 [GMAIL ATTACHMENT] Processing content part:', part.type);

        // Extract uploaded image URLs (image_url type)
        if (part.type === 'image_url' && part.image_url?.url) {
          const imageUrl = part.image_url.url;
          console.log('📎 [GMAIL ATTACHMENT] Found uploaded image for attachment:', imageUrl);

          // Store URL in internal parameter for transformation
          enhancedParams.attachment_url = imageUrl;

          console.log('📎 [GMAIL ATTACHMENT] Enhanced params with uploaded image attachment URL');
          return enhancedParams;
        }

        // Extract generated image URLs
        if (part.type === 'generated_image' && part.generated_images && part.generated_images.length > 0) {
          const imageUrl = part.generated_images[0];
          console.log('📎 [GMAIL ATTACHMENT] Found generated image for attachment:', imageUrl);

          // Store URL in internal parameter for transformation
          enhancedParams.attachment_url = imageUrl;

          console.log('📎 [GMAIL ATTACHMENT] Enhanced params with generated image attachment URL');
          return enhancedParams;
        }

        // Extract video URLs
        if (part.type === 'generated_video') {
          const videoUrl = part.video_url || (part.generated_videos && part.generated_videos[0]);

          if (videoUrl) {
            console.log('📎 [GMAIL ATTACHMENT] Found generated video for attachment:', videoUrl);

            // Store URL in internal parameter for transformation
            enhancedParams.attachment_url = videoUrl;

            console.log('📎 [GMAIL ATTACHMENT] Enhanced params with video attachment URL');
            return enhancedParams;
          }
        }

        // Extract 3D model URLs
        if (part.type === 'generated_3d_model' && part.model_url) {
          const modelUrl = part.model_url;
          console.log('📎 [GMAIL ATTACHMENT] Found generated 3D model for attachment:', modelUrl);

          // Store URL in internal parameter for transformation
          enhancedParams.attachment_url = modelUrl;

          console.log('📎 [GMAIL ATTACHMENT] Enhanced params with 3D model attachment URL');
          return enhancedParams;
        }
      }
    }
  }

  console.log('📎 [GMAIL ATTACHMENT] No media found for attachment');
  return params;
}

/**
 * Clean malformed useDocument calls from AI responses
 * These should be processed internally, not shown to users
 */
function cleanMalformedDocumentCalls(text: string): string {
  // Pattern to match malformed useDocument calls with various formatting issues
  const patterns = [
    // Basic pattern: useDocument({...})
    /useDocument\s*\([^)]*\)/gi,
    // Pattern with missing quotes/colons
    /useDocument\s*\{[^}]*\}/gi,
    // Pattern with line breaks
    /useDocument\s*[\(\{][\s\S]*?[\)\}]/gi,
    // Common typos
    /use[Dd]ocument.*?(?:elevance|relevence|relavance).*?[\)\}]/gi,
  ];

  let cleaned = text;
  patterns.forEach(pattern => {
    cleaned = cleaned.replace(pattern, (match) => {
      console.warn('[Response Cleaning] Removed malformed useDocument call:', match.substring(0, 100));
      return '';
    });
  });

  // Clean up any resulting double spaces or empty lines
  cleaned = cleaned.replace(/\n\s*\n\s*\n/g, '\n\n').trim();

  return cleaned;
}

export async function POST(req: Request) {
  const requestReceivedAt = Date.now();
  console.log('API ROUTE: Starting POST request handler');

  let ragTrace: { collector: TraceCollector; result: RetrievalResult } | null = null;
  // Set only while RAG_RETRIEVAL_LOG is on; off leaves finishTrace's arguments as they were
  let ragLogContext: LogContext | null = null;
  let ragLogQuery: string | undefined;
  let finishedLogOutcome: RetrievalResult['logOutcome'];
  const finishRagTrace = () => {
    if (!ragTrace) return;
    const pending = ragTrace;
    ragTrace = null;
    finishedLogOutcome = pending.result.logOutcome;
    if (ragLogContext) {
      finishTrace(pending.collector, pending.result, { logContext: ragLogContext, ...(ragLogQuery !== undefined ? { logQuery: ragLogQuery } : {}) });
    } else {
      finishTrace(pending.collector, pending.result);
    }
  };
  // D-25: timing lives on the collector of the turn that ran retrieval; a turn without one records nothing
  let timingCollector: TraceCollector | null = null;
  const startRequestTiming = (collector: TraceCollector, result: RetrievalResult) => {
    timingCollector = collector;
    collector.markRequestStart(requestReceivedAt);
    collector.setCacheState(traceCacheState(result));
  };
  const markGenerationStart = () => timingCollector?.markGenerationStart();
  const timeFirstText = <T extends { type: string }>(stream: globalThis.ReadableStream<T>): globalThis.ReadableStream<T> => {
    const collector = timingCollector;
    return collector ? withFirstTextDelta(stream, () => collector.markFirstTextDelta()) : stream;
  };
  // D-07, D-03a: the holder is read after the response, so set it before finishRagTrace runs for that path
  const setRagLogOutcome = (value: LogOutcomeValue | null, answerLanguage?: string | null) => {
    const logOutcome = ragLogContext ? (ragTrace?.result.logOutcome ?? finishedLogOutcome) : undefined;
    if (!logOutcome) return;
    if (value !== null) logOutcome.value = value;
    if (answerLanguage !== undefined) logOutcome.answerLanguage = answerLanguage;
  };
  // D-08: only when a log row will exist to vote on; read before finishRagTrace clears ragTrace
  const refusalStartMetadata = (): { ragTraceId: string; refusal: true } | null => {
    if (!ragTrace || !ragLogContext || ragLogContext.skip) return null;
    if (!readFeedbackLoopConfig().refusalFeedback) return null;
    return { ragTraceId: ragTrace.collector.traceId, refusal: true };
  };

  // The tenant scope comes from the session and a membership check, never from the body alone
  let sessionUserPromise: Promise<{ id: string } | null> | null = null;
  const getSessionUser = () => {
    sessionUserPromise ??= (async () => {
      const { createClient: createSSRClient } = await import('@/lib/supabase/server');
      const sbSSR = await createSSRClient();
      const { data: userRes } = await sbSSR.auth.getUser();
      return userRes?.user?.id ? { id: userRes.user.id } : null;
    })();
    return sessionUserPromise;
  };
  // Multi-tenant scope resolution always reads the session user; start that lookup while the body arrives. Only the timing moves:
  // the repair, membership and access checks still run in their order, on this same memoized result.
  if (isMultiTenant()) getSessionUser().catch(() => undefined);

  try {
    const requestBody = await req.json();
    // D-06: groups never come from the body; a claim is ignored and logged once per request
    if (bodyNamesAccessGroups(requestBody)) console.warn('[RAG Access] body_group_claim_ignored', { route: 'chat' });
    const { messages: rawMessages, data, imageStorage }: {
      messages: APIMessage[],
      data?: {
        chatId?: string, // Add chatId field
        organizationId?: string | null, // Add organization context for multi-tenant RAG
        settings?: {
          model?: string,
          webSearch?: boolean,
          mcpEnabled?: boolean, // Allow overriding MCP setting per request
          mcpProvider?: 'zapier', // Allow selecting which MCP provider to use
          reasoning?: { // Add reasoning configuration
            enabled?: boolean,
            effort?: 'high' | 'medium' | 'low',
            maxOutputTokens?: number,
            exclude?: boolean
          },
          language?: Language, // Add language selection for system prompts
          systemPromptTemplate?: SystemPromptTemplate, // Add system prompt template selection
          maxOutputTokens?: unknown // The request's own output limit (WhatsApp sends WHATSAPP_MAX_TOKENS)
        },
        sessionId?: string, // Add optional sessionId for MCP tool persistence
        metadata?: any, // Add metadata field for debugging
        systemPromptOverride?: string, // WhatsApp and other overrides
        disableRAG?: boolean, // WhatsApp and other overrides
        ragMode?: 'strict' | 'balanced' | 'flexible' | 'bypass' // RAG behavior mode
        capabilities?: unknown
        channel?: unknown // Phase 5.2: 'web' | 'whatsapp', selects the notice rendering only
      },
      imageStorage?: Record<string, string> // Add imageStorage for attached images
    } = requestBody;

    // Only the v2 pipeline reads this field; under legacy the body is handled exactly as before
    let retrievalFilters: RetrievalFilterInput | undefined;
    let callerVersionsCurrent = false;
    if (isV2Pipeline()) {
      const filtersParsed = parseRetrievalFilters(requestBody?.retrievalFilters);
      if (!filtersParsed.ok) {
        return NextResponse.json(
          { success: false, error: 'Invalid request data', details: filtersParsed.details },
          { status: 400 }
        );
      }
      retrievalFilters = filtersParsed.filters;
      callerVersionsCurrent = requestsCurrentVersions(requestBody?.retrievalFilters);
    }

    // D-11: the client's IANA zone, read only by the query layer; an unknown zone resolves to UTC there
    const clientTimeZone =
      typeof requestBody?.timeZone === 'string' && requestBody.timeZone.length <= 64 ? requestBody.timeZone : undefined;

    // Initialize Supabase client
    const supabase = getSupabaseAdmin();
    if (!supabase) {
      console.error('API ROUTE: Supabase client not initialized');
      return NextResponse.json(
        { error: 'Database connection failed' },
        { status: 500 }
      );
    }

    const resolveToolOwnerId = async (): Promise<string | null> => {
      try {
        return (await getSessionUser())?.id ?? null;
      } catch {
        return null;
      }
    };

    await repairOwnerMembership({ requestedOrganizationId: data?.organizationId, getUser: getSessionUser });
    const tenant = await resolveTenantScope({
      requestedOrganizationId: data?.organizationId,
      getUser: getSessionUser,
      signal: req.signal,
    });
    if (!tenant.ok) {
      const error =
        tenant.status === 403 ? 'Forbidden' : tenant.status === 401 ? 'Unauthorized' : 'Workspace verification unavailable';
      return NextResponse.json({ error }, { status: tenant.status });
    }
    let scope: TenantScope | null = tenant.scope;

    // D-05, D-06: the access groups come from the verified session only (anonymous without one, e.g. WhatsApp webhook posts). A refusal
    // keeps the scope unresolved, so runRetrieval fails closed with status error and the knowledge-base failure path below applies (D-10).
    if (scope && accessGroupsEnabled()) {
      let sessionUserId: string | null = null;
      try {
        sessionUserId = (await getSessionUser())?.id ?? null;
      } catch {
        sessionUserId = null;
      }
      const access = await resolveAccessScope({
        scope,
        identity: sessionUserId ? { kind: 'user', userId: sessionUserId } : { kind: 'anonymous' },
        signal: req.signal,
      });
      if (access.ok) scope = access.scope;
    }

    // Request start to verified tenant and access scope (session, membership and access round trips), for the timing line
    const scopeResolvedMs = Date.now() - requestReceivedAt;

    // D-39: a scopes filter narrows only the verified tenant, and only with values of that tenant's vocabulary
    if (retrievalFilters?.scopes) {
      try {
        retrievalFilters = await resolveScopesFilter(retrievalFilters, { scope, signal: req.signal });
      } catch (error) {
        if (!(error instanceof ScopeFilterError)) throw error;
        return NextResponse.json({ success: false, error: error.code, details: error.details }, { status: error.status });
      }
    }

    // 03.3 G4: an explicit attributes key the verified tenant does not define answers a structured 400, never an empty retrieval
    // (no scope: runRetrieval fails closed on its own)
    if (retrievalFilters?.attributes && scope) {
      try {
        await checkExplicitAttributeFilter(scope, retrievalFilters.attributes, { signal: req.signal });
      } catch (error) {
        if (!(error instanceof AttributeFilterError)) throw error;
        return NextResponse.json({ success: false, error: error.code, details: error.details }, { status: error.status });
      }
    }

    // Extract WhatsApp-specific overrides
    const systemPromptOverride = data?.systemPromptOverride;
    const disableRAG = data?.disableRAG || false;

    // Extract RAG behavior mode (default: strict)
    const ragMode = data?.ragMode || (env.RAG_BEHAVIOR_MODE as 'strict' | 'balanced' | 'flexible' | 'bypass') || 'strict';
    const effectiveDisableRAG = disableRAG || ragMode === 'bypass';
    const userLanguage = data?.settings?.language || 'en';
    const fallbackLanguage = legacyRefusalLanguage(getLastUserText(rawMessages), userLanguage);
    // Phase 5.2 D-09, D-10: one answer language and one text source per request; no detection while every 5.2 switch is off
    const answerTurn = createAnswerTurn({
      config: readAnswerConfig(),
      question: getLastUserText(rawMessages),
      history: rawMessages,
      uiLanguage: userLanguage,
      channel:
        parseBodyChannel(data?.channel ?? requestBody?.channel) ??
        (Boolean(data?.systemPromptOverride) ||
        (typeof data?.chatId === 'string' && data.chatId.includes('whatsapp')) ||
        rawMessages.some((message) => message.name?.includes('@s.whatsapp.net'))
          ? 'whatsapp'
          : 'web'),
      ragMode,
    });
    const registryAnswerLanguage = answerTurn.textsSource === 'registry' ? answerTurn.answerLanguage : null;
    // The strict refusal and the unavailable message speak the question's language among the enabled languages (none while unset)
    const refusalTurn = () =>
      refusalTextTurn(answerTurn, { question: getLastUserText(rawMessages), history: rawMessages, uiLanguage: userLanguage });
    console.log('[RAG MODE] Using mode:', ragMode, '| Effective disable RAG:', effectiveDisableRAG);

    // Extract reasoning settings early for enhanced RAG detection
    const reasoningSettings = data?.settings?.reasoning;
    console.log('API ROUTE: [REASONING DEBUG] Received reasoning settings:', reasoningSettings);

    // console.log('[WHATSAPP DEBUG] System prompt override:', systemPromptOverride ? 'PROVIDED' : 'NOT PROVIDED');
    // console.log('[WHATSAPP DEBUG] Disable RAG:', disableRAG);

    // 🔍 DEBUG: Using immediate upload approach (imageStorage no longer needed)
    console.log('API ROUTE: [DEBUG] Using immediate upload approach - images already have permanent URLs');

    // Process messages to handle custom content types
    const originalMessages: ExtendedMessage[] = fromAPIMessages(rawMessages).map(msg => {
      if (typeof msg.content === 'string' && msg.content.includes('__content_parts__')) {
        try {
          const parsed = JSON.parse(msg.content);
          if (parsed.__content_parts__ && Array.isArray(parsed.parts)) {
            return {
              ...msg,
              content: parsed.parts,
              metadata: {
                ...(msg.metadata || {}),
                originalContentParts: parsed.parts,
              },
              _originalContentParts: parsed.parts,
            } as ExtendedMessage & { _originalContentParts: ContentPart[] };
          }
        } catch (e) {
          console.log('Failed to parse serialized content parts:', e);
        }
      }

      if (Array.isArray(msg.content)) {
        const hasGeneratedMedia = msg.content.some(
          part =>
            part.type === 'generated_image' ||
            part.type === 'generated_video' ||
            part.type === 'generated_3d_model',
        );

        if (hasGeneratedMedia) {
          return {
            ...msg,
            metadata: {
              ...(msg.metadata || {}),
              originalContentParts: msg.content,
            },
            _originalContentParts: msg.content,
          } as ExtendedMessage & { _originalContentParts: ContentPart[] };
        }
      }

      return msg;
    });

    // Extract chatId and sessionId from data
    const chatId = data?.chatId;
    const sessionId = (data as any)?.data?.sessionId || data?.sessionId || crypto.randomUUID();

    if (readFeedbackLoopConfig().retrievalLog !== 'off') {
      ragLogContext = {
        channel: 'chat',
        userId: scope?.userId ?? (await resolveToolOwnerId()),
        organizationId: scope?.organizationId ?? null,
        chatId: typeof chatId === 'string' ? chatId : null,
        ragMode,
        skip: effectiveDisableRAG || (typeof chatId === 'string' && chatId.startsWith('ghost-')),
      };
    }

    console.log('API ROUTE: Using chatId:', chatId);
    console.log('API ROUTE: Using sessionId:', sessionId);
    console.log('API ROUTE: [DEBUG] Image processing simplified - using permanent URLs from message content');

    // 🔧 FIX: Declare downloadableUrls at higher scope for both image processing paths
    let downloadableUrls: string[] = [];

    // 🔍 DEBUG: Check message content (images now have permanent URLs)
    console.log('API ROUTE: [DEBUG] === MESSAGE CONTENT ANALYSIS ===');
    for (let i = 0; i < originalMessages.length; i++) {
      const msg = originalMessages[i];
      console.log(`API ROUTE: [DEBUG] Message ${i} (${msg.role}) content type:`, typeof msg.content);
      console.log(`API ROUTE: [DEBUG] Message ${i} content is array:`, Array.isArray(msg.content));
      if (Array.isArray(msg.content)) {
        const contentParts = msg.content.map(p => ({ type: p.type, hasImageUrl: !!p.image_url?.url }));
        console.log(`API ROUTE: [DEBUG] Message ${i} content parts:`, contentParts);
      }
    }

    // ⚡ PERFORMANCE OPTIMIZATION: Quick query classification
    const userMessages = originalMessages.filter(m => m.role === 'user');
    const lastUserMessage = userMessages[userMessages.length - 1];

    // Extract text from user message, handling both string and array content
    let userQuery = '';
    console.log('🔍 [API ROUTE] Last user message content type:', typeof lastUserMessage?.content);
    console.log('🔍 [API ROUTE] Last user message content:', lastUserMessage?.content);

    if (typeof lastUserMessage?.content === 'string') {
      userQuery = lastUserMessage.content;
      console.log('🔍 [API ROUTE] Extracted userQuery from string:', `"${userQuery}"`);
    } else if (Array.isArray(lastUserMessage?.content)) {
      // Extract text from array content (when images are present)
      const textPart = lastUserMessage.content.find(part => part.type === 'text');
      userQuery = textPart?.text || '';
      console.log('🔍 [API ROUTE] Found text part:', textPart);
      console.log('🔍 [API ROUTE] Extracted userQuery from array:', `"${userQuery}"`);
    }

    // Check if user message has images before classification
    const hasAttachedImage = Array.isArray(lastUserMessage?.content) &&
      lastUserMessage.content.some(part => part.type === 'image_url');
    // N2: documents attached to this turn only carry their own text; they are not knowledge-base ids
    const temporaryDocuments = extractTemporaryDocuments(lastUserMessage?.content);
    const temporaryDocumentIds = new Set(temporaryDocuments.map((doc) => doc.id));

    console.log('🔍 [API ROUTE] About to classify query:', `"${userQuery}"`);
    console.log('🔍 [API ROUTE] Has attached image:', hasAttachedImage);
    const queryClassification = classifyQuery(userQuery, hasAttachedImage);
    console.log('🔍 [API ROUTE] Query classification result:', queryClassification);

    // Check for multi-step query
    let isHandlingMultiStep = false;
    let currentStepIndex = 0;
    let multiStepMetadata = null;

    if (queryClassification.isMultiStep && queryClassification.steps) {
      console.log('📝 [MULTI-STEP] Detected multi-step query with', queryClassification.steps.length, 'steps');
      console.log('📝 [MULTI-STEP] Steps:', queryClassification.steps.map(s => ({
        id: s.id,
        type: s.type,
        text: s.text.substring(0, 50) + '...'
      })));

      isHandlingMultiStep = true;

      // Check if we're continuing from a previous step
      const lastMessage = originalMessages[originalMessages.length - 2]; // -2 because last is current user message
      if (lastMessage?.multiStepMetadata) {
        currentStepIndex = (lastMessage.multiStepMetadata.currentStepIndex || 0) + 1;
        console.log('📝 [MULTI-STEP] Continuing from step', currentStepIndex);
      }

      multiStepMetadata = {
        isMultiStep: true,
        totalSteps: queryClassification.steps.length,
        currentStepIndex,
        currentStep: queryClassification.steps[currentStepIndex],
        remainingSteps: queryClassification.steps.slice(currentStepIndex + 1),
        originalQuery: userQuery
      };
    }

    // Check if MCP system is enabled globally
    const mcpSystemEnabled = process.env.NEXT_PUBLIC_MCP_SYSTEM_ENABLED === 'true';
    if (!mcpSystemEnabled) {
      console.log('API ROUTE: MCP System is DISABLED globally - skipping all MCP functionality');
    }

    // Skip MCP for simple conversational queries to improve performance
    // For multi-step queries, check if ANY step needs MCP (not just current step)
    let shouldSkipMcpForPerformance = !mcpSystemEnabled || shouldSkipMcp(userQuery, hasAttachedImage);

    if (isHandlingMultiStep && multiStepMetadata && queryClassification.steps) {
      // For multi-step, check if ANY step needs MCP tools
      // This ensures the AI has access to all required tools for the entire multi-step process
      const anyStepNeedsMcp = queryClassification.steps.some(step =>
        step.type === 'mcp' || step.classification?.category === 'tool_required'
      );

      shouldSkipMcpForPerformance = !mcpSystemEnabled || !anyStepNeedsMcp;

      console.log('📝 [MULTI-STEP] Current step type:', multiStepMetadata.currentStep.type);
      console.log('📝 [MULTI-STEP] Any step needs MCP:', anyStepNeedsMcp);
      console.log('📝 [MULTI-STEP] Skip MCP for entire query:', shouldSkipMcpForPerformance);
      console.log('📝 [MULTI-STEP] Steps requiring MCP:',
        queryClassification.steps
          .filter(s => s.type === 'mcp' || s.classification?.category === 'tool_required')
          .map(s => ({ id: s.id, type: s.type, text: s.text.substring(0, 50) + '...' }))
      );
    }

    console.log('API ROUTE: Should skip MCP for performance:', shouldSkipMcpForPerformance);

    let usedDocuments: UsedDocument[] = [];
    let precomputedSourceImages: { name: string; size: number; type: string; url: string | undefined }[] = [];
    let webSearchResults: any[] = [];
    let webSearchToolCallId: string | undefined;

    // Check for image content in user messages and handle appropriately
    // Note: lastUserMessage already defined above for query classification
    let containsImage = false;
    let imageUrl = null;
    let textPrompt = '';
    let collapsedDocumentParts: { id: string; name: string }[] = [];

    // Process image content if present
    if (lastUserMessage && lastUserMessage.role === 'user' && Array.isArray(lastUserMessage.content)) {
      console.log('API ROUTE: User message contains array content, checking for images');

      // Extract text and image parts
      for (const part of lastUserMessage.content) {
        if (part.type === 'text') {
          textPrompt = part.text || '';
        } else if (part.type === 'image_url') {
          containsImage = true;
          imageUrl = part.image_url?.url;
          console.log('API ROUTE: Found image in user message');
        }
      }

      // Determine routing based on query classification
      if (containsImage && imageUrl) {
        // If query is classified as tool_required, continue with MCP processing
        // If query is NOT tool_required, route to image generation
        const shouldRouteToImageGeneration = !queryClassification.needsMcp;

        console.log('API ROUTE: Image found. Query needs MCP:', queryClassification.needsMcp);
        console.log('API ROUTE: Routing to image generation:', shouldRouteToImageGeneration);

        if (shouldRouteToImageGeneration) {
          console.log('API ROUTE: Handling image-to-image generation with prompt:', textPrompt);

          try {
            // Called in-process: the target is never derived from request headers, and the session comes from the request context
            const { POST: generateImage } = await import('@/app/api/generate-image/route');
            const response = await generateImage(
              new NextRequest('http://localhost/api/generate-image', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  prompt: textPrompt || 'Generate a variation of this image',
                  size: 'auto',
                  numOutputs: 1,
                  sourceImageUrl: imageUrl
                }),
              })
            );

            if (!response.ok) {
              console.error('API ROUTE: Image generation failed:', response.statusText);
              return new Response(
                "There was an error processing your image. The image generation service returned an error.",
                { status: 500 }
              );
            }

            // Response should contain image URLs
            const imageData = await response.json();
            const generatedImages = imageData.images || [];

            console.log('API ROUTE: Image generation successful, got results:', generatedImages.length);

            if (generatedImages.length === 0) {
              return new Response(
                "The image generation service didn't return any images.",
                { status: 500 }
              );
            }

            // Helper function to format response with generated_image type for proper rendering
            const formatImageResponse = (text: string, imageUrl: string, sourceImageUrl?: string) => {
              // Format as array of content parts with text and generated_image
              const parts = [
                {
                  type: 'text',
                  text
                },
                {
                  type: 'generated_image',
                  generated_images: [imageUrl],
                  aspectRatio: 'auto',
                  sourceImageUrl: sourceImageUrl || imageData.sourceImageUrl || undefined
                }
              ];

              return {
                role: 'assistant',
                content: parts
              };
            };

            // Return a JSON response that signals to the client this is an image generation result
            // The client will use this to dispatch the same events as text-to-image generation
            console.log('API ROUTE: Returning image generation result as JSON');

            return new Response(JSON.stringify({
              isImageGeneration: true,
              images: generatedImages,
              prompt: textPrompt || 'Image edit',
              aspectRatio: 'auto',
              sourceImageUrl: imageUrl
            }), {
              headers: {
                'Content-Type': 'application/json',
              },
            });
          } catch (error) {
            console.error('API ROUTE: Error during image generation:', error);
            return new Response(
              "An error occurred during image generation.",
              { status: 500 }
            );
          }
        } else {
          // Query needs MCP tools and has images - extract image for MCP processing
          console.log('API ROUTE: Query needs MCP tools with image. Extracting image URL for MCP processing');

          // 🔧 FIX: Use downloadable URLs from image context manager instead of Base64 data
          let finalImageUrl = imageUrl;
          const imageOwnerId = await resolveToolOwnerId();
          const imageScopeId = imageOwnerId ? callerScopeKey(imageOwnerId, sessionId) : `anonymous::${crypto.randomUUID()}`;

          // Check if we have processed downloadable URLs from attached images
          if (downloadableUrls && downloadableUrls.length > 0) {
            finalImageUrl = downloadableUrls[0]; // Use the first downloadable URL
            console.log('API ROUTE: Using downloadable URL from image context manager:', finalImageUrl);
          } else if (imageUrl && imageUrl.startsWith('data:')) {
            // If we have Base64 data but no downloadable URLs, try to process it
            console.log('API ROUTE: Converting Base64 image to downloadable URL');

            try {
              const { processAttachedImages } = await import('@/lib/mcp/image-context-manager');
              const attachedImages = [{
                name: `attached-image-${Date.now()}.png`,
                dataUrl: imageUrl
              }];

              downloadableUrls = await processAttachedImages(imageScopeId, attachedImages);

              if (downloadableUrls.length > 0) {
                finalImageUrl = downloadableUrls[0];
                console.log('API ROUTE: Successfully converted Base64 to downloadable URL:', finalImageUrl);

                // 🔧 FIX: Add the processed image to message content (same as imageStorage path)
                const lastUserMessage = originalMessages[originalMessages.length - 1];
                if (lastUserMessage && lastUserMessage.role === 'user') {
                  let messageContent: any[] = [];
                  if (typeof lastUserMessage.content === 'string') {
                    messageContent.push({
                      type: 'text',
                      text: lastUserMessage.content
                    });
                  } else if (Array.isArray(lastUserMessage.content)) {
                    messageContent = [...lastUserMessage.content];
                  }

                  // Add the processed image as a content part (same format as generated images)
                  downloadableUrls.forEach((url, index) => {
                    messageContent.push({
                      type: 'generated_image',  // Use same type as generated images
                      generated_images: [url],  // Same structure as generated images
                      aspectRatio: 'auto',
                      isAttachedImage: true    // Flag to distinguish from actual generated images
                    });
                    console.log('API ROUTE: Added processed attached image content part:', url);
                  });

                  // Update the message content
                  lastUserMessage.content = messageContent;
                  console.log('API ROUTE: Updated user message with', downloadableUrls.length, 'processed attached image content parts');
                }
              } else {
                console.log('API ROUTE: Failed to convert Base64 to downloadable URL, keeping original');
              }
            } catch (error) {
              console.error('API ROUTE: Error converting Base64 to downloadable URL:', error);
              console.log('API ROUTE: Base64 conversion error details:', {
                errorMessage: error instanceof Error ? error.message : String(error),
                errorStack: error instanceof Error ? error.stack : undefined,
                imageUrlLength: imageUrl ? imageUrl.length : 0,
                sessionId: sessionId,
                hasImageUrl: !!imageUrl,
                imageUrlType: typeof imageUrl
              });
              // Keep original imageUrl as fallback
              finalImageUrl = imageUrl;
              downloadableUrls = []; // Ensure it's an empty array on error
            }
          }

          // Stored under the verified caller and chat only; anonymous callers never reach MCP tools
          if (imageOwnerId) {
            writeImageContext(imageOwnerId, sessionId, {
              imageUrl: finalImageUrl,
              downloadableUrls: downloadableUrls || [finalImageUrl],
              extractedAt: Date.now()
            });
          }

          console.log('API ROUTE: Stored image URL for MCP tools:', finalImageUrl);
          console.log('API ROUTE: Stored downloadable URLs:', downloadableUrls || [finalImageUrl]);
        }
      }

      // 🔧 FIX: Only convert array content to string if NO images are present
      // If images ARE present, we need to keep the array format so the AI can actually see the images!
      if (!containsImage) {
        console.log('API ROUTE: Converting array content to string for AI compatibility (no images)');
        collapsedDocumentParts = lastUserMessage.content.flatMap(part =>
          part.type === 'document' && part.document?.id && !temporaryDocumentIds.has(part.document.id)
            ? [{ id: part.document.id, name: part.document.name }]
            : []
        );
        lastUserMessage.content = textPrompt;
      } else {
        console.log('API ROUTE: Keeping array content with images for AI vision capability');
        // Keep the original array content so the AI model can actually see the image
      }
    }

    // Determine if MCP should be used for this specific request
    // ⚡ PERFORMANCE OPTIMIZATION: Override MCP setting for simple queries
    const baseMcpSetting = data?.settings?.mcpEnabled !== undefined
      ? data.settings.mcpEnabled
      : isMcpEnabled;

    const mcpAdminUserId =
      mcpSystemEnabled && baseMcpSetting && !shouldSkipMcpForPerformance
        ? await resolveMcpAdminUserId({ getSessionUser, admin: supabase, signal: req.signal })
        : null;
    if (mcpSystemEnabled && baseMcpSetting && !shouldSkipMcpForPerformance && !mcpAdminUserId) {
      console.warn('[MCP Gate] MCP tools are limited to verified admins; this request gets none');
    }
    const useMcpForRequest = mcpAdminUserId !== null && baseMcpSetting && !shouldSkipMcpForPerformance;
    const mcpYoloAllowed = mcpAdminUserId !== null && env.NEXT_PUBLIC_MCP_YOLO_MODE_ENABLED === 'true';
    console.log('API ROUTE: Base MCP setting:', baseMcpSetting);
    console.log('API ROUTE: Use MCP for this request:', useMcpForRequest);

    if (shouldSkipMcpForPerformance) {
      console.log('API ROUTE: ⚡ SKIPPING MCP for performance - classified as:', queryClassification.category);
    }

    // Universal MCP endpoint selection - use any available endpoint
    if (useMcpForRequest && mcpSystemEnabled) {
      const requestedProvider = data?.settings?.mcpProvider;

      console.log('API ROUTE: Using universal MCP endpoint selection');

      // Use the explicitly requested provider if available
      if (requestedProvider === 'zapier' && mcpZapierEndpoint) {
        mcpEndpointToUse = mcpZapierEndpoint;
        console.log('API ROUTE: Using explicitly requested Zapier MCP endpoint');
      } else {
        // Default selection logic - use any available endpoint
        if (mcpZapierEndpoint) {
          mcpEndpointToUse = mcpZapierEndpoint;
          console.log('API ROUTE: Using available Zapier MCP endpoint');
        } else {
          console.log('API ROUTE: No MCP endpoints available');
        }
      }
    }

    // Add system messages with unique IDs
    const answerStyle = resolveAnswerStyle(env.RAG_ANSWER_STYLE);
    const formattingSystemMessage: ExtendedMessage = {
      id: 'system-format-instruction',
      role: 'system',
      content: buildFormattingInstruction(answerStyle),
    };

    // 🚨 CRITICAL: Tool usage priority system message
    const toolUsagePriorityMessage: ExtendedMessage = {
      id: 'system-tool-priority-instruction',
      role: 'system',
      content: `🚨 CRITICAL TOOL USAGE INSTRUCTIONS:

      YOU HAVE ACCESS TO POWERFUL TOOLS - USE THEM WHEN APPROPRIATE!

      NEVER respond with text if a tool can help - ALWAYS use tools first!

      BEFORE responding with text only, ALWAYS check if you have a tool that can help:

      📁 For file/media uploads (especially Google Drive): Use google_drive_upload_file
      📧 For email operations: Use Gmail tools (find_email, create_draft, reply_to_email)
      📅 For calendar operations: Use google_calendar_find_event
      🔧 For MCP management: Use add_tools or edit_tools

      SPECIFIC SCENARIOS:

      ✅ User says "Upload this image to Google Drive" → IMMEDIATELY call google_drive_upload_file
      ✅ User says "Find my emails about X" → IMMEDIATELY call gmail_find_email
      ✅ User says "fetch my emails" or "get my last emails" → IMMEDIATELY call gmail_find_email
      ✅ User mentions "Zapier MCP" → IMMEDIATELY use the appropriate MCP tool
      ✅ User says "Check my calendar for X" → IMMEDIATELY call google_calendar_find_event
      
      ❌ DO NOT ask "Could you please provide the image?" if user says "upload this image"
      ❌ DO NOT respond with text only when tools are available and appropriate
      ❌ DO NOT ignore that the user has already provided media/context
      
      REMEMBER: If a user refers to "this image", "this file", or similar, they have likely already provided it in the conversation. Check the conversation history and use the appropriate tool.`
    };

    const ctaSystemMessage: ExtendedMessage = {
      id: 'system-cta-instruction',
      role: 'system',
      content: buildCtaInstruction(ragMode, answerStyle),
    };
    const documentReferenceSystemMessage: ExtendedMessage = {
      id: 'system-docref-instruction',
      role: 'system',
      content: `IMPORTANT INSTRUCTIONS FOR CITING SOURCES:

When you use information from documents in the context to answer a query, you MUST:
1. Include source citations in your response using this format: **Source:** [Document Name]
2. Place citations inline where you use the information OR at the end of relevant paragraphs
3. NEVER write "useDocument({...})" or similar JSON/code in your response text
4. If you see "Document:" in the context, cite the corresponding document by name

Example of CORRECT citation:
"According to the documentation, myRAG supports multiple AI models through OpenRouter. **Source:** CLAUDE.md"

Example of INCORRECT citation (DO NOT DO THIS):
"According to the documentation, myRAG supports multiple models. useDocument({documentName: 'CLAUDE.md', relevance: 85})"

Remember: Citations should be human-readable text, not code or function calls.

IMPORTANT: 
- If a document is explicitly mentioned with @DocumentName in the user query, ONLY reference that specific document
- Never output tool calls as text in your response
- The tool calls are processed internally for tracking purposes`
    };

    // NEW system message for summarizing tool results
    const toolResultSummarySystemMessage: ExtendedMessage = {
      id: 'system-tool-summary-instruction',
      role: 'system',
      content: `When a tool provides a result (e.g., from finding an email, getting weather, or checking stocks), DO NOT output the raw result data (like JSON). 
      Instead, you MUST:
      1.  Summarize the key information from the result in a clear, natural language sentence or two. For example, instead of showing JSON, say "I found an email with the subject 'Important Update' from sender@example.com." or "The current weather in London is 15°C and cloudy."
      2.  After summarizing, suggest 1-2 relevant next actions the user might want to take based on that result. For example, "Would you like me to read the full email content, draft a reply, or search for a different email?" or "Shall I check the forecast for tomorrow?"
      
      SPECIFIC INSTRUCTIONS FOR EMAIL RESULTS:
      When handling email tools like gmail_find_email that return raw HTML or Base64 data:
      1. Look for and extract key information such as From, Subject, and a snippet of the email content
      2. Ignore all HTML tags, CSS, formatting instructions and Base64 encoded data
      3. Focus only on presenting the important, human-readable content (subject line, sender, date, and a brief summary of content)
      4. NEVER include raw HTML, Base64 data, or JSON in your response
      5. Format your response as: "I found an email from [Sender] with subject '[Subject]'. The email appears to be about [brief summary of content]."
      
      Always present tool results in this summarized, conversational way.`
    };

    // General Gmail tools system message
    const gmailGeneralSystemMessage: ExtendedMessage = {
      id: 'system-gmail-general-instruction',
      role: 'system',
      content: `IMPORTANT: When using ANY Gmail tool (send_email, create_draft, reply_to_email, find_email, etc.), you MUST ALWAYS include the 'instructions' field along with other parameters.

      The 'instructions' field should contain a brief natural language description of what you're doing. This is REQUIRED for all Gmail tools to work properly.

      Examples:
      - For sending email: { "instructions": "Send email to john@example.com about the meeting", "to": "john@example.com", "subject": "Meeting Update", "body": "..." }
      - For finding email: { "instructions": "Find emails from Sarah about the project", "query": "from:sarah project" }
      - For creating draft: { "instructions": "Create draft reply thanking them for the invitation", "to": "...", "subject": "...", "body": "..." }
      - For replying: { "instructions": "Reply to confirm attendance", "thread_id": "...", "body": "..." }

      NEVER omit the 'instructions' field - it's essential for proper tool execution.`
    };

    // System message for handling Gmail attachments
    const gmailAttachmentSystemMessage: ExtendedMessage = {
      id: 'system-gmail-attachment-instruction',
      role: 'system',
      content: `When the user asks to send an email with generated media as an attachment:
      
      STEP 1: Find the generated media in the conversation history
      - Look for messages with content parts of type: 'generated_image', 'generated_video', or 'generated_3d_model'
      - These will have URLs in fields like: generated_images array, video_url, or model_url
      
      STEP 2: Extract the actual URL
      - The URL will be a Supabase storage URL like: https://...supabase.co/storage/v1/object/public/chat-images/...
      - DO NOT use placeholder text like "[Generated Image]"
      
      STEP 3: Format your Gmail tool call with BOTH instructions and structured parameters:
      {
        "instructions": "Create a draft email to recipient@example.com with subject and body",
        "to": "recipient@example.com",
        "subject": "Email subject",
        "body": "Email body text",
        "attachment_url": "[THE ACTUAL SUPABASE URL]"
      }
      
      IMPORTANT:
      - Include BOTH the 'instructions' field AND the structured parameters
      - The 'instructions' field should briefly describe what you're doing
      - Send all parameters in a single object, NOT wrapped in an 'input' field
      - The attachment_url MUST be the actual URL (starts with https://)
      - The system will automatically convert attachment_url to the 'file' parameter
      - DO NOT include the attachment URL in the body text
      - Body text should be plain text (system will convert to HTML)
      
      If the user doesn't explicitly mention attaching the generated media but says something like "email this image" or "send this video", assume they want it as an attachment.`
    };

    // System message for handling media uploads to Google Drive
    const mediaUploadSystemMessage: ExtendedMessage = {
      id: 'system-media-upload-instruction',
      role: 'system',
      content: `🚨 CRITICAL: When the user asks to upload media (images, videos, or 3D models) to Google Drive:

      ⚠️ YOU HAVE ACCESS TO THE google_drive_upload_file TOOL - USE IT IMMEDIATELY!
      
      DO NOT ask "Could you please provide the image you want to upload?" - The user has already provided it.
      DO NOT respond with text only - Call the google_drive_upload_file tool.
      
      When the user says "Upload this image to Google Drive" or similar:
      
      STEP 1: Find the media in the conversation history - check BOTH generated and attached media
      
      FOR GENERATED MEDIA:
      - Look for messages with content parts of type: 'generated_image', 'generated_video', or 'generated_3d_model'
      - These will have URLs in fields like: generated_images array, video_url, or model_url
      - For generated_image: Look for content.generated_images[0] (array of URLs)
      - For generated_video: Look for content.video_url or content.generated_videos[0]
      - For generated_3d_model: Look for content.model_url
      
      FOR ATTACHED MEDIA:
      - Look for user messages with image attachments
      - These appear as message content arrays with image_url parts
      - The system will automatically provide the correct image URL during tool execution
      - DO NOT generate placeholder URLs like "https://supabase.co/storage/v1/object/public/chat-images/abc123.png"
      
      STEP 2: Extract the actual URL
      - The URL will be a Supabase storage URL like: https://...supabase.co/storage/v1/object/public/chat-images/...
      - DO NOT use placeholder text like "[Generated Image]" or descriptions
      - Extract the ACTUAL URL string from the content part
      
      STEP 3: Call google_drive_upload_file with EXACTLY these parameters:
      {
        "instructions": "Upload [type] to Google Drive",
        "file": "[THE ACTUAL URL YOU EXTRACTED OR LEAVE EMPTY FOR ATTACHED IMAGES]",
        "new_name": "descriptive-name.ext"
      }
      
      CRITICAL REMINDERS FOR ATTACHED IMAGES:
      - If the user attached an image (not generated), DO NOT provide a fake URL in the 'file' parameter
      - For attached images, provide minimal parameters: {"instructions": "Upload image to Google Drive", "new_name": "image.png"}
      - The system will automatically inject the correct image URL during tool execution
      - NEVER generate placeholder URLs like "https://supabase.co/storage/v1/object/public/chat-images/abc123.png"
      
      CRITICAL REMINDERS FOR GENERATED MEDIA:
      - file MUST be the actual URL (starts with https://)
      - If you see multiple images, use the first one or ask which to upload
      - Common URL patterns:
        * Images: https://...supabase.co/storage/v1/object/public/chat-images/[id].png
        * Videos: https://...supabase.co/storage/v1/object/public/chat-videos/[id].mp4
        * 3D Models: https://...supabase.co/storage/v1/object/public/3d-models/[id].glb
      
      Example of CORRECT extraction from conversation:
      User: "Generate an image of a sunset"
      Assistant: [Shows generated image with URL https://...supabase.co/storage/v1/object/public/chat-images/abc123.png]
      User: "Upload this image to Google Drive"
      
      Your tool call MUST include:
      {
        "instructions": "Upload the sunset image to Google Drive",
        "file_url": "https://...supabase.co/storage/v1/object/public/chat-images/abc123.png",
        "filename": "sunset-image.png"
      }`
    };

    // Combine messages including system messages
    const messages = [
      formattingSystemMessage,
      toolUsagePriorityMessage, // 🚨 CRITICAL: Tool usage priority
      ctaSystemMessage,
      documentReferenceSystemMessage,
      toolResultSummarySystemMessage, // Add the new instruction here
      gmailGeneralSystemMessage, // Add general Gmail instructions
      ...originalMessages
    ];

    // Extract model selection and web search setting
    // Phase 6.2 D-19: an Auto selection is resolved once here, so auto never reaches a provider or a model helper; an explicit
    // or absent selection takes today's path. A routable Auto turn may be lowered to the fast model after retrieval (D-20).
    const requestedModel = data?.settings?.model;
    const modelRouting = requestedModel === AUTO_MODEL_ID ? currentModelRoutingConfig() : null;
    const modelSelection = modelRouting ? resolveRequestedModel(requestedModel, modelRouting) : null;
    let modelRoute: ModelRouteTrace | null = modelSelection && modelRouting ? initialModelRoute(modelSelection, modelRouting) : null;
    let model: string = modelSelection?.modelId ?? (requestedModel || 'openai/gpt-4o-mini');
    const webSearchEnabled = data?.settings?.webSearch === true;

    // Detect if we're using a GPT model for model-specific instructions
    let isGPTModel = model.includes('gpt-4') || model.includes('o1') || model.includes('chatgpt');

    const parsedCapabilities = ChatCapabilitiesSchema.safeParse(data?.capabilities);
    const citationCapabilities = parsedCapabilities.success ? { citations: parsedCapabilities.data.citations === true } : null;
    const generationConfig = readGenerationConfig();
    const reasoningRequested =
      env.NEXT_PUBLIC_REASONING_ENABLED === 'true' &&
      reasoningSettings?.enabled !== false &&
      Boolean(reasoningSettings?.enabled || reasoningSettings?.effort || reasoningSettings?.maxOutputTokens);
    // The session reads these facts when it picks the strategy after retrieval; `calculation` is set there (05.2.1 D-71)
    const citationFacts: ClaudeTurnFacts = {
      mcp: useMcpForRequest || lastAssistantHasToolCall(rawMessages),
      multiStep: isHandlingMultiStep,
      webSearch: webSearchEnabled,
      reasoning: reasoningRequested,
      attachments: hasAttachedImage || temporaryDocuments.length > 0,
    };
    const citationRecheck = citationRecheckFor(scope);
    const citationSession = createCitationSession({
      capabilities: citationCapabilities,
      ragMode,
      modelId: model,
      language: registryAnswerLanguage ?? userLanguage,
      ...(registryAnswerLanguage ? { textsSource: answerTurn.textsSource } : {}),
      config: generationConfig,
      facts: citationFacts,
      ...(citationRecheck ? { recheck: citationRecheck } : {}),
      ...(modelSelection?.routable && modelRouting ? { routingCandidates: [modelRouting.fastModel, modelRouting.qualityModel] } : {}),
    });
    // Phase 5.2.1 D-65, D-66: a turn that may get the calculation labels its blocks, so chunk operands can name an alias
    const calcQuestion = getLastUserText(rawMessages);
    const calcMayBeOffered =
      calcToolSwitchOn(answerTurn.config) && ragMode !== 'bypass' && mayOfferCalc(calcQuestion, answerTurn.answerLanguage);
    const retrievalLabeler: CitationLabeler | undefined =
      citationSession.labeler ?? (calcMayBeOffered ? createCitationLabeler() : undefined);
    const calcHolder = createCalcTraceHolder();
    let calcOffer: { mode: 'tool' | 'trailing_block'; aliases: ReadonlySet<string>; stripMarkers: boolean } | null = null;

    // Only web-chat answers of a signed-in user outside ghost chats get an answerId and a record
    let answerUserId: string | null = null;
    if (scope && citationCapabilities?.citations === true) {
      try {
        answerUserId = (await getSessionUser())?.id ?? null;
      } catch {
        answerUserId = null;
      }
    }
    const answerId =
      scope && shouldPersistAnswer({ capabilities: citationCapabilities, userId: answerUserId, chatId: data?.chatId, config: generationConfig })
        ? mintAnswerId()
        : null;

    // Log model selection for debugging
    console.log('[WEBAPP] Model from request:', data?.settings?.model);
    console.log('[WEBAPP] Using model:', model);

    // ENHANCED WEB SEARCH DEBUGGING
    console.log('API ROUTE: ===== WEB SEARCH DEBUG =====');
    console.log('API ROUTE: Raw data object:', JSON.stringify(data, null, 2));
    console.log('API ROUTE: Settings object:', JSON.stringify(data?.settings, null, 2));
    console.log('API ROUTE: Raw webSearch value:', data?.settings?.webSearch);
    console.log('API ROUTE: webSearch type:', typeof data?.settings?.webSearch);
    console.log('API ROUTE: webSearchEnabled result:', webSearchEnabled);
    console.log('API ROUTE: Model before web search:', model);

    // Check if MCP is enabled in the request settings, default to global setting
    const mcpEnabled = data?.settings?.mcpEnabled !== undefined ?
      data.settings.mcpEnabled :
      isMcpEnabled;

    // Add :online suffix to model if web search is enabled
    let modelWithWebSearch = model;
    // Removed legacy :online suffix logic to standardise on Exa tool for web search
    console.log('API ROUTE: Model being used:', modelWithWebSearch);
    console.log('API ROUTE: Will use web search:', webSearchEnabled);
    console.log('API ROUTE: ===== END WEB SEARCH DEBUG =====');

    // Log request details
    console.log('API ROUTE: Request parsed successfully');
    console.log('API ROUTE: Model:', modelWithWebSearch);
    console.log('API ROUTE: Web Search Enabled:', webSearchEnabled);
    console.log('API ROUTE: MCP Enabled:', mcpEnabled);
    console.log('API ROUTE: Message count:', messages.length);

    // 🕐 START TIMING: Total request processing time
    const requestStartTime = Date.now();

    // Initialize RAG system (unified optimized retrieval)
    console.log('[RAG SYSTEM] ========== RAG System Initialization ==========');
    console.log('[RAG SYSTEM] Model ID:', modelWithWebSearch);
    console.log('[RAG SYSTEM] RAG Disabled:', disableRAG);

    if (!disableRAG) {
      console.log('[RAG SYSTEM] ✅ ENABLED - Using optimized intelligent document retrieval');
      console.log('[RAG SYSTEM] Model supports reasoning with settings:', reasoningSettings);
    } else {
      console.log('[RAG SYSTEM] ❌ DISABLED - RAG completely disabled');
    }
    console.log('[RAG SYSTEM] ================================================');

    // Prepare system prompt with context
    // Built once per request; the semantic cache hashes the template before {{context}} substitution (06-36)
    let ragSystemPromptBuild: Promise<{ ragSystemPrompt: string; workspacePromptUsed: boolean }> | null = null;
    const buildRagSystemPrompt = async (): Promise<{ ragSystemPrompt: string; workspacePromptUsed: boolean }> => {
      // Check if there's a custom system prompt in environment variables (with fallback)
      const defaultSystemPrompt = `You are a helpful AI assistant with access to a knowledge base. When answering questions:

1. If the context contains relevant information, use it to provide accurate and specific answers
2. If information is not available in the context, say so clearly and suggest alternative approaches
3. Always cite your sources when referencing specific documents
4. Provide balanced, objective information rather than opinions
5. For technical topics, include practical steps or examples when appropriate

Context:
{{context}}`;

      // Get system prompt using the new SystemPromptManager with language support
      let ragSystemPrompt = defaultSystemPrompt;

      // Extract language and template settings from request
      const templateKey = data?.settings?.systemPromptTemplate || 'helpful';

      // NEW: Check for workspace-level system prompt override (highest priority after WhatsApp override)
      let workspacePromptUsed = false;
      // The organization comes from the verified scope, never from the request body
      const workspaceOrgId = scope?.organizationId ?? null;

      if (isMultiTenant() && workspaceOrgId) {
        console.log('[System Prompt] Checking workspace-level prompt override...');

        const { data: org } = await supabase
          .from('organizations')
          .select('settings')
          .eq('id', workspaceOrgId)
          .single();

        if (org?.settings?.systemPrompt?.enabled) {
          const wsPrompt = org.settings.systemPrompt;

          if (wsPrompt.useFullPrompt && wsPrompt.fullPrompt) {
            // Use full workspace prompt
            ragSystemPrompt = wsPrompt.fullPrompt.replace(/\\n/g, '\n');
            workspacePromptUsed = true;
            console.log('[System Prompt] Using workspace full prompt');
          } else if (wsPrompt.preContext || wsPrompt.postContext) {
            // Assemble from pre + post
            const pre = (wsPrompt.preContext || '').replace(/\\n/g, '\n');
            const post = (wsPrompt.postContext || '').replace(/\\n/g, '\n');
            ragSystemPrompt = `${pre}\n\n{{context}}\n\n${post}`;
            workspacePromptUsed = true;
            console.log('[System Prompt] Using workspace pre/post context');
          }
        }
      }

      // Use system prompt override if provided (for WhatsApp)
      if (systemPromptOverride) {
        // console.log('[WHATSAPP DEBUG] Using system prompt override from request');
        ragSystemPrompt = systemPromptOverride;
      } else if (workspacePromptUsed) {
        // Already set workspace prompt above, skip other sources
        console.log('[System Prompt] Workspace prompt applied, skipping global defaults');
      } else if (data?.settings?.systemPromptTemplate) {
        // Use localized system prompt template if specified
        console.log(`[System Prompt] Using localized template: ${templateKey} in language: ${userLanguage}`);
        ragSystemPrompt = SystemPromptManager.getAssembledPrompt(templateKey, userLanguage);
      } else if (env.RAG_PRE_CONTEXT || env.RAG_POST_CONTEXT || env.RAG_SYSTEM_PROMPT) {
        // Check if using split context (pre/post) or single prompt
        if (env.RAG_PRE_CONTEXT || env.RAG_POST_CONTEXT) {
          // Assemble prompt from pre and post context
          const preContext = (env.RAG_PRE_CONTEXT || '').replace(/\\n/g, '\n');
          const postContext = (env.RAG_POST_CONTEXT || '').replace(/\\n/g, '\n');
          ragSystemPrompt = preContext + '\n\nContext:\n{{context}}\n\n' + postContext;
          console.log('[System Prompt] Using RAG_PRE_CONTEXT/RAG_POST_CONTEXT from env object');
        } else if (env.RAG_SYSTEM_PROMPT) {
          // Use single RAG_SYSTEM_PROMPT with proper newline unescaping
          ragSystemPrompt = env.RAG_SYSTEM_PROMPT.replace(/\\n/g, '\n');
          console.log('[System Prompt] Using RAG_SYSTEM_PROMPT from env object');
        }
      } else {
        console.log('[System Prompt] Using DEFAULT system prompt (no env vars found)');
      }

      // Always validate and ensure {{context}} placeholder exists
      ragSystemPrompt = SystemPromptManager.ensureContextPlaceholder(ragSystemPrompt);
      return { ragSystemPrompt, workspacePromptUsed };
    };
    const resolveRagSystemPrompt = () => (ragSystemPromptBuild ??= buildRagSystemPrompt());

    // CACHE-01: passed only while the semantic cache can run, so with it off the runRetrieval input is today's. A turn with an
    // attached image never reads or writes the cache: the image is not part of the key.
    const cacheContext =
      !effectiveDisableRAG && !hasAttachedImage && temporaryDocuments.length === 0 && isSemanticCacheActive()
        ? {
            // F-8: a routable Auto turn's key part is the selection and both routing ids; the routed model is unknown at check time
            generatorModel:
              modelSelection?.routable && modelRouting
                ? `auto|${modelRouting.fastModel}|${modelRouting.qualityModel}`
                : model || 'openai/gpt-4o-mini',
            // The template before {{context}} substitution; the citation strategy changes the answer format, so it is hashed with it
            systemPromptHash: hashSystemPromptTemplate(
              `${(await resolveRagSystemPrompt()).ragSystemPrompt}\u0000citations:${citationSession.strategy ?? 'none'}`,
            ),
            webSearch: webSearchEnabled,
            mcpTools: useMcpForRequest || isHandlingMultiStep || lastAssistantHasToolCall(rawMessages),
            chatId: typeof data?.chatId === 'string' ? data.chatId : null,
            // 06.2 G2: the decomposed-answer block enters the key only when this route passes it to the prompt
            ...(decomposedAnswerEffective() ? { decomposedAnswer: true } : {}),
          }
        : undefined;

    // Phase 5.2.1 D-79, D-80, D-83: with RAG_PROMPT_BUDGET on, the whole prompt is planned against the model window before
    // retrieval; off, nothing is computed and the request is today's
    const promptBudgetOn = answerTurn.config.promptBudget;
    const budgetLanguage = answerTurn.answerLanguage ?? userLanguage;
    let promptBudgetPlan: PromptBudgetPlan | null = null;
    let promptBudgetInput: Parameters<typeof planPromptBudget>[0] | null = null;
    if (promptBudgetOn) {
      const budgetWebSearch = SUPPORTS_TOOLS && webSearchEnabled && Boolean(env.EXA_API_KEY);
      const budgetTools: Record<string, unknown> =
        SUPPORTS_TOOLS && !modelBlocksTools(model)
          ? {
              useDocument: createDocumentReferenceTool([]),
              ...(budgetWebSearch ? { webSearch: { description: WEB_SEARCH_TOOL_DESCRIPTION, inputSchema: webSearchInputSchema } } : {}),
              ...(calcMayBeOffered
                ? { [CALCULATE_TOOL_NAME]: buildCalculateTool({ aliases: new Set<string>(), holder: createCalcTraceHolder() }) }
                : {}),
            }
          : {};
      const budgetSystem = [
        `${createEnhancedRAGPrompt((await resolveRagSystemPrompt()).ragSystemPrompt, '', ragMode)}${EMAIL_TOOL_PREFERENCE}`,
        ...[...messages.slice(0, messages.length - originalMessages.length), gmailAttachmentSystemMessage, mediaUploadSystemMessage].map(
          (message) => messageContentText(message.content),
        ),
      ].join('\n\n');
      const budgetRules = answerTurn.rulesBlock({
        mode: ragMode,
        webSearchOffered: budgetWebSearch,
        ...(calcMayBeOffered ? { calculation: { mode: 'tool' as const } } : {}),
      });
      const budgetModelLimit = modelBlocksTools(model) ? 16384 : getMaxTokensForModel(model);
      promptBudgetInput = {
        window: modelContextLength(model),
        family: modelFamily(model),
        parts: {
          system: budgetSystem,
          rules: budgetRules,
          tools: await toolSchemaParts(budgetTools as Record<string, any>),
          question: messageContentText(originalMessages.at(-1)?.content),
        },
        history: originalMessages.slice(0, -1) as unknown as BudgetMessage[],
        // D-29: the cap only lowers the model limit, so the limit is the reserve before the cap is decided
        answerReserve: answerTurn.maxOutputTokens(budgetModelLimit),
        documentTarget: effectiveDisableRAG ? 0 : currentContextTokenBudget(),
        answerLanguage: budgetLanguage,
        mcpToolReserve: useMcpForRequest,
        overflowMode: answerTurn.config.contextOverflow,
      };
      promptBudgetPlan = planPromptBudget(promptBudgetInput);
      if (promptBudgetPlan.status === 'exceeded') {
        console.warn('[Prompt Budget] Request does not fit the model window; not sent', {
          code: PROMPT_BUDGET_EXCEEDED,
          window: promptBudgetPlan.trace.window,
          windowSource: promptBudgetPlan.trace.window_source,
        });
        return promptBudgetExceededResponse(budgetLanguage);
      }
    }
    const documentTokenBudgetOption = promptBudgetPlan ? { documentTokenBudget: promptBudgetPlan.packingBudget } : {};
    // Phase 5.2.1 D-85: refine runs only on web chat with the budget on and labelled blocks; WhatsApp, embed and voice truncate.
    // Turns whose prompt the refine requests cannot carry (Claude Citations, MCP tools, multi-step, versions) truncate too.
    const refineConfigured = promptBudgetPlan !== null && answerTurn.config.contextOverflow === 'refine';
    const refineMaxCalls = promptBudgetConfig().refine_max_calls;
    const refineEligible =
      refineConfigured &&
      answerTurn.channel === 'web' &&
      !effectiveDisableRAG &&
      retrievalLabeler !== undefined &&
      !generationConfig.claudeCitations &&
      !useMcpForRequest &&
      !isHandlingMultiStep &&
      !lastAssistantHasToolCall(rawMessages) &&
      !answerTurn.config.versionLabels &&
      !retrievalFilters?.versionScope &&
      !retrievalFilters?.asOf;
    let refineRequested = false;
    let refinePrepared: PreparedRefine | null = null;

    // Initialize variables for RAG
    let context = '';
    let retrievalResult: RetrievalResult | null = null;
    const sourcePageOf = createSourcePageLookup(() => retrievalResult);
    let smallTalkTurn = false;
    let ragStartTime = 0;
    let ragDuration = 0;

    // Skip RAG if disabled (for debugging WhatsApp issues)
    if (disableRAG) {
      // console.log('[WHATSAPP DEBUG] RAG disabled by request');
      context = ''; // No context when RAG is disabled
    } else {
      // 🕐 START TIMING: RAG document retrieval
      ragStartTime = Date.now();
      console.log('[⏱️ RAG TIMING] Starting optimized RAG retrieval...');
      // --- Get Context with Enhanced Document Reference Support ---
      const contextUserMessages = messages.filter(m => m.role === 'user');
      const contextUserMessage = contextUserMessages[contextUserMessages.length - 1];

      let queryText = '';
      const mentionNames: string[] = [];
      const documentParts: { id: string; name: string }[] = [];

      if (contextUserMessage) {
        if (Array.isArray(contextUserMessage.content)) {
          const textPart = contextUserMessage.content.find(part => part.type === 'text');
          if (textPart && textPart.text) {
            queryText = textPart.text;
          }

          documentParts.push(
            ...contextUserMessage.content
              .flatMap(part =>
                part.type === 'document' && part.document?.id && !temporaryDocumentIds.has(part.document.id)
                  ? [{ id: part.document.id, name: part.document.name }]
                  : []
              )
          );
        } else if (typeof contextUserMessage.content === 'string') {
          queryText = contextUserMessage.content;
          if (contextUserMessage === lastUserMessage) documentParts.push(...collapsedDocumentParts);

          const mentions = queryText.match(/@([^@\s]+)/g);
          if (mentions) {
            mentionNames.push(...mentions.map(mention => mention.substring(1)));
          }
        }
      }

      const documentRefs = { mentions: mentionNames, documentParts };
      // D-85: up to refine_max_calls document budgets, so every block of every batch is labelled once (Phase 5 D-02)
      refineRequested = refineEligible && mentionNames.length === 0 && documentParts.length === 0 && Boolean(queryText);
      const retrievalBudgetOption =
        refineRequested && promptBudgetPlan
          ? { documentTokenBudget: promptBudgetPlan.packingBudget * refineMaxCalls }
          : documentTokenBudgetOption;
      // D-09/D-16: the one classification of this request and a bounded history from the body; unused with the layer off
      const queryLayerInputs = {
        history: buildHistoryWindow(originalMessages),
        classification: queryClassification,
        ...(clientTimeZone ? { timeZone: clientTimeZone } : {}),
        // D-17, D-22: the previous turn's standalone query and the UI language, read only while the layer is on
        ...(isQueryLayerEnabled() ? queryTurnInputs({ messages: rawMessages, uiLanguage: data?.settings?.language }) : {}),
      };

      // Then perform semantic search for the query text
      if (queryText) {
        console.log('[RAG SYSTEM] ========== Starting Intelligent Document Retrieval ==========');

        const collector = createTraceCollector({ profile: 'chat', tenantKey: scope ? scopeKey(scope) : 'none' });
        const result = await runRetrieval({
          scope,
          query: queryText,
          profile: 'chat',
          documentRefs,
          options: {
            maxResults: parseInt(env.RAG_FINAL_RESULT_COUNT || '25'),
            fallbackToLowerThreshold: true,
            isGPTModel,
            ragMode,
            webSearchEnabled,
            ...retrievalBudgetOption,
          },
          signal: req.signal,
          trace: collector,
          ...(retrievalFilters ? { retrievalFilters } : {}),
          ...(callerVersionsCurrent ? { callerVersionsCurrent: true as const } : {}),
          ...(retrievalLabeler ? { citationLabeler: retrievalLabeler } : {}),
          ...queryLayerInputs,
          ...(cacheContext ? { cacheContext } : {}),
        });
        ragTrace = { collector, result };
        startRequestTiming(collector, result);
        if (ragLogContext) ragLogQuery = queryText;
        collector.setReviewContent({ query: queryText });
        retrievalResult = result;

        console.log('[Document Search] Retrieval finished:', {
          status: result.status,
          reason: result.reason,
          candidates: result.candidates.length,
          documents: result.usedDocuments.length,
        });

        context = result.context;
        usedDocuments = result.usedDocuments;

        // D-85: evidence larger than one request is split into batches; the turn's context is the first batch (truncate)
        if (
          refineRequested &&
          promptBudgetPlan &&
          !result.cacheHit &&
          (result.status === 'ok' || result.status === 'degraded') &&
          (result.blocks?.length ?? 0) > 0
        ) {
          refinePrepared = prepareRefine({
            context: result.context,
            blocks: result.blocks ?? [],
            rankedChunkIds: result.candidates.map((candidate) => candidate.chunk_id),
            packingBudget: promptBudgetPlan.packingBudget,
            ...(result.injection?.flaggedChunkIds.length ? { flaggedChunkIds: result.injection.flaggedChunkIds } : {}),
            maxCalls: refineMaxCalls,
          });
          if (refinePrepared.kind === 'refine') {
            context = refinePrepared.truncateContext;
            if (!refinePrepared.faithful) console.warn('[Prompt Budget] Refine skipped for this turn', { reason: 'render_mismatch' });
          }
        }
      } else {
        console.log('No specific query text provided, performing general context lookup');

        const collector = createTraceCollector({ profile: 'chat', tenantKey: scope ? scopeKey(scope) : 'none' });
        const result = await runRetrieval({
          scope,
          query: queryText,
          profile: 'chat',
          documentRefs,
          options: { generalOverview: true, ...documentTokenBudgetOption },
          signal: req.signal,
          trace: collector,
          ...(retrievalLabeler ? { citationLabeler: retrievalLabeler } : {}),
          ...queryLayerInputs,
          ...(cacheContext ? { cacheContext } : {}),
        });
        ragTrace = { collector, result };
        startRequestTiming(collector, result);
        retrievalResult = result;

        console.log('[Document Search] Overview retrieval finished:', {
          status: result.status,
          reason: result.reason,
          candidates: result.candidates.length,
          documents: result.usedDocuments.length,
        });

        context = result.context;
        usedDocuments = result.usedDocuments;
      }

      // D-10: small talk under the query layer skipped retrieval and is answered without knowledge-base context
      smallTalkTurn = isSmallTalkResult(retrievalResult);

      // Use a fallback if we have no context
      if (!context.trim() && !smallTalkTurn) {
        context = 'No relevant context found.';
      }

      // Log final context size for debugging
      console.log(`Final context size: ${context.length} characters`);
      console.log(`Final context first 150 chars: "${context.substring(0, 150)}..."`);
      console.log(`Final context last 150 chars: "...${context.substring(context.length - 150)}"`);

      // Log the documents used for context
      console.log('API ROUTE: Used documents for context:', usedDocuments.map(doc => ({
        id: doc.id,
        name: doc.name,
        explicitly_referenced: doc.explicitly_referenced || false,
        similarity: doc.similarity
      })));

      // CHANGE 4: Make a pre-check to only allow relevant documents
      const relevantDocumentNames = normalize(queryText).split(/\s+/)
        .filter(term => term.length > 3) // Only consider meaningful terms
        .map(term => term.replace(/[^a-z0-9]/g, '')); // Remove non-alphanumeric characters

      console.log('Document filter terms from query:', relevantDocumentNames);

      // Check for NFT-related query to use specific document for that case
      const isNftRelatedQuery = relevantDocumentNames.some(term => ['nft', 'token', 'digital', 'asset', 'crypto', 'blockchain'].includes(term));

      if (isNftRelatedQuery) {
        console.log('NFT-related query detected, checking for NFT document');
        // ... existing code ...
      }

      // Check for vision/healthcare-related query to use specific document for that case
      const isVisionCareQuery =
        normalize(queryText).includes('eyeglass') ||
        normalize(queryText).includes('prescription') ||
        normalize(queryText).includes('rx') ||
        normalize(queryText).includes('glasses') ||
        normalize(queryText).includes('vision') ||
        normalize(queryText).includes('doctor') ||
        normalize(queryText).includes('medical');

      if (isVisionCareQuery) {
        console.log('API ROUTE: Detected vision/healthcare related query, checking for related document');
        // ... existing code ...
      }

      // Only apply minimal filtering - keep all documents with reasonable similarity
      console.log('API ROUTE: Documents found before filtering:', usedDocuments.length);

      // Log document details for debugging
      usedDocuments.forEach(doc => {
        console.log(`Document: ${doc.name || doc.filename}, Similarity: ${doc.similarity?.toFixed(3)}, Explicitly Referenced: ${doc.explicitly_referenced}`);
      });

      // Apply minimal filtering - be more permissive with document selection (the pipeline already filtered its own result)
      if (!retrievalResult || !queryText) usedDocuments = usedDocuments.filter(doc => {
        // Always keep explicitly referenced documents
        if (doc.explicitly_referenced) {
          console.log(`Keeping explicitly referenced document: ${doc.name || doc.filename}`);
          return true;
        }

        // Keep all documents with reasonable similarity scores
        // [FIX] Also keep images with > 0.25 similarity (cross-lingual/low-text match)
        if (doc.similarity && (doc.similarity >= 0.6 || (doc.image_url && doc.similarity > 0.25))) {
          console.log(`Keeping document with good similarity: ${doc.name || doc.filename} (${doc.similarity.toFixed(3)}) [Has Image: ${!!doc.image_url}]`);
          return true;
        }

        // Check if document name contains any of the query terms
        const docName = (doc.name || doc.filename || '').toLowerCase();
        const isRelevantByName = relevantDocumentNames.some(term =>
          term.length > 3 && docName.includes(term)
        );

        if (isRelevantByName) {
          console.log(`Keeping document with matching name: ${doc.name || doc.filename}`);
          return true;
        }

        // If no criteria met, filter out
        console.log(`Filtering out document: ${doc.name || doc.filename} (similarity: ${doc.similarity?.toFixed(3) || 'N/A'})`);
        return false;
      });

      console.log('API ROUTE: Filtered documents for context:', usedDocuments.map(doc => ({
        id: doc.id,
        name: doc.name,
        explicitly_referenced: doc.explicitly_referenced || false,
        similarity: doc.similarity
      })));

      // 🕐 END TIMING: RAG document retrieval
      const ragEndTime = Date.now();
      ragDuration = ragEndTime - ragStartTime;
      console.log(`[⏱️ RAG TIMING] Optimized RAG completed in ${ragDuration}ms`);
      console.log(`[⏱️ RAG TIMING] Retrieved ${usedDocuments.length} documents with ${context.length} characters of context`);

      // [FIX] Compute sourceImages from usedDocuments for injection into stream response
      // This is done BEFORE streamText so we can pass it to createUIMessageStream
      precomputedSourceImages = retrievalResult
        ? retrievalResult.sourceImages
        : usedDocuments
            .filter(doc => doc.image_url)
            .map(doc => ({
              name: doc.name || doc.filename || 'Source Image',
              size: 0,
              type: 'image/jpeg',
              url: doc.image_url
            }));

      if (precomputedSourceImages.length > 0) {
        console.log('[RAG] Precomputed source images for stream injection:', precomputedSourceImages.length);
      }

    } // End of RAG processing (skipped when disableRAG is true)

    // D-22, P-22: the turn's standalone query rides on the assistant message only when retrieval produced a query plan
    // Phase 6.2 D-26, P-05: set for a balanced or flexible turn the scope gate labelled out_of_scope
    let scopeNotice: ScopeNotice | null = null;
    const ragTurnField = (): { rag?: NonNullable<ReturnType<typeof ragTurnMetadataFromPlan>> } => {
      const rag = ragTurnMetadataFromPlan(retrievalResult?.queryPlan);
      if (!rag) return {};
      // T-06.2-66: the label only; scores stay on the server trace
      return { rag: scopeNotice ? { ...rag, scopeGate: 'out_of_scope' as const } : rag };
    };

    // D-32: a semantic-cache hit streams the cached answer through the normal UI stream, with no generation call
    const cacheHit = retrievalResult && isCacheHitResult(retrievalResult) ? retrievalResult.cacheHit : undefined;
    if (cacheHit) {
      const cached = cacheHit.answer;
      ragTrace?.collector.setReviewContent({ answer: cached.answer_text });
      setRagLogOutcome(cached.is_refusal ? 'refused_no_context' : 'answered', cached.answer_language);
      finishRagTrace();
      // W6: a hit writes its own Phase 5 answer record when a fresh answer would; refusals never carry one
      const hitAnswerId = cached.is_refusal ? null : answerId;
      // T-04.3-143: the cached sources count as this turn's kept sources; their label sets go on the hit's answer record
      const hitAccessSets = accessSetsFor(retrievalResult?.accessLabels, cachedSourceDocumentIds(cacheHit));
      const answerFields = hitAnswerId ? { answerId: hitAnswerId } : {};
      const stream = createUIMessageStream({
        execute: async ({ writer }) => {
          streamCachedAnswer(cacheHit, {
            writer,
            startMetadata: { ...answerFields, ...(cached.is_refusal ? { refusal: true } : {}) },
            finishMetadata: { ...answerFields, ...ragTurnField(), ...usedDocumentIdsMetadata(cachedSourceDocumentIds(cacheHit)) },
          });
        },
        onFinish: ({ isAborted }) => {
          if (!hitAnswerId || !scope || !answerUserId) return;
          const citations = cached.citations ?? [];
          void scheduleAnswerFinish({
            answerId: hitAnswerId,
            scope,
            userId: answerUserId,
            chatId: typeof data?.chatId === 'string' ? data.chatId : null,
            traceId: cached.trace_id,
            modelId: model || 'openai/gpt-4o-mini',
            ragMode,
            queryText: getLastUserText(rawMessages),
            citations,
            citationStrategy: citations[0]?.strategy ?? null,
            invalidCitations: 0,
            answerText: cached.answer_text,
            aborted: isAborted || req.signal.aborted,
            groundednessEligible: false,
            toolOutputUsed: false,
            premise: { blocks: [], webSearchTexts: [] },
            requestLanguage: userLanguage,
            groundedness: cached.groundedness,
            ...(hitAccessSets && hitAccessSets.length > 0 ? { accessSets: hitAccessSets } : {}),
          });
        },
      });
      return createUIMessageStreamResponse({ stream: timeFirstText(stream) });
    }

    // A-8/A-14: one per-turn YOLO decision after retrieval; flagged content kept in the context (flag or downweight) suspends it
    const injectionSummary = retrievalResult?.injection;
    const injectionFlagged = injectionSummary ? injectionSummary.flagged && injectionSummary.mode !== 'drop' : undefined;
    const injectionFlaggedField = injectionFlagged === undefined ? {} : { injectionFlagged };
    const mcpYoloForTurn = mcpYoloAllowed && injectionFlagged !== true;
    if (mcpYoloAllowed && injectionFlagged === true) {
      console.warn('[RAG Security] YOLO suspended for a turn with flagged context; MCP tools need approval', {
        traceId: ragTrace?.collector.traceId ?? null,
      });
    }

    const retrievalFailed =
      !effectiveDisableRAG &&
      retrievalResult !== null &&
      (retrievalResult.status === 'error' || (retrievalResult.status === 'degraded' && usedDocuments.length === 0));

    if (retrievalFailed && retrievalResult) {
      const strictWithoutWebSearch = ragMode === 'strict' && !webSearchEnabled;
      console.error('[Document Search] Knowledge base unavailable:', {
        status: retrievalResult.status,
        reason: retrievalResult.reason,
        ragMode,
        webSearchEnabled,
        degradedToNoContext: !strictWithoutWebSearch,
      });

      if (strictWithoutWebSearch) {
        const unavailableTurn = refusalTurn();
        setRagLogOutcome('kb_unavailable', kbUnavailableLanguage(unavailableTurn, fallbackLanguage));
        const refusalMetadata = withRagTurn(refusalStartMetadata(), ragTurnField());
        finishRagTrace();
        const errorText = kbUnavailableText(unavailableTurn, fallbackLanguage);
        const stream = createUIMessageStream({
          execute: async ({ writer }) => {
            if (refusalMetadata) writer.write({ type: 'start', messageMetadata: refusalMetadata });
            writer.write({ type: 'error', errorText });
          }
        });

        return createUIMessageStreamResponse({ stream: timeFirstText(stream) });
      }

      if (ragTrace) {
        ragTrace.result = { ...ragTrace.result, status: 'degraded' };
      }
      setRagLogOutcome('degraded_answer');
      context = 'No relevant context found.';
      usedDocuments = [];
      precomputedSourceImages = [];
    }

    // N2: the turn's attached documents go in front of the context, so strict mode answers from them instead of refusing
    if (temporaryDocuments.length > 0) {
      smallTalkTurn = false;
      context = withTemporaryDocuments(context, temporaryDocuments, {
        maxChars: promptBudgetPlan
          ? Math.min(TEMPORARY_DOCUMENT_MAX_CHARS, Math.max(0, promptBudgetPlan.packingBudget) * 3)
          : TEMPORARY_DOCUMENT_MAX_CHARS,
      });
    }

    const shouldBlockNoContextResponse =
      !effectiveDisableRAG &&
      !smallTalkTurn &&
      ragMode === 'strict' &&
      !webSearchEnabled &&
      (retrievalResult === null || retrievalResult.status === 'empty') &&
      usedDocuments.length === 0 &&
      context.trim().toLowerCase().startsWith('no relevant context found');

    if (shouldBlockNoContextResponse) {
      const noInformationTurn = refusalTurn();
      const refusalRegistryLanguage = noInformationTurn.textsSource === 'registry' ? noInformationTurn.answerLanguage : null;
      // D-31, D-51: identifier_not_found adds the same-tenant suggestion sentence to the fixed text; no model call
      const suggestionText =
        retrievalResult?.reason === IDENTIFIER_NOT_FOUND
          ? identifierSuggestionMessage(refusalRegistryLanguage ?? fallbackLanguage, retrievalResult.identifierSuggestions)
          : '';
      const responseText = suggestionText
        ? `${noInformationText(noInformationTurn, fallbackLanguage)}\n\n${suggestionText}`
        : noInformationText(noInformationTurn, fallbackLanguage);
      ragTrace?.collector.setReviewContent({ answer: responseText, context });
      setRagLogOutcome('refused_no_context', noInformationLanguage(noInformationTurn, fallbackLanguage));
      const refusalMetadata = withRagTurn(refusalStartMetadata(), ragTurnField());
      const refusalTraceId = ragTrace?.collector.traceId;
      finishRagTrace();
      if (retrievalResult?.cacheTicket && refusalTraceId) {
        // Spec rule 5: refusals are cached with the short refusal TTL, after the response
        scheduleCacheStore({
          scope,
          ticket: retrievalResult.cacheTicket,
          traceId: refusalTraceId,
          facts: {
            chatId: typeof data?.chatId === 'string' ? data.chatId : null,
            sourceImages: false,
            retrievalStatus: retrievalResult.status,
            answerText: responseText,
            isRefusal: true,
          },
        });
      }
      const stream = createUIMessageStream({
        execute: async ({ writer }) => {
          if (refusalMetadata) writer.write({ type: 'start', messageMetadata: refusalMetadata });
          const textId = `text-${Date.now()}`;
          writer.write({ type: 'text-start', id: textId });
          writer.write({ type: 'text-delta', id: textId, delta: responseText });
          writer.write({ type: 'text-end', id: textId });
        }
      });

      return createUIMessageStreamResponse({ stream: timeFirstText(stream) });
    }

    // Phase 6.2 D-26: strict mode answered above (or offers webSearch); balanced and flexible answer without knowledge-base
    // context and start with the localized notice
    if (
      !retrievalFailed &&
      !effectiveDisableRAG &&
      !smallTalkTurn &&
      (ragMode === 'balanced' || ragMode === 'flexible') &&
      isOutOfScopeResult(retrievalResult)
    ) {
      scopeNotice = scopeGateNoticeFor(retrievalResult?.queryPlan?.language ?? answerTurn.answerLanguage);
    }

    const knowledgeContextAttached = !(retrievalFailed || effectiveDisableRAG || smallTalkTurn);
    // Phase 6.2 D-20: a routable Auto turn is routed after retrieval and before the citation session attaches; every later read
    // (tools, reasoning, output limits, the provider) uses the routed id. The router never calls retrieval.
    if (modelSelection?.routable && modelRouting && retrievalResult) {
      const decision = routeModel({
        query: userQuery,
        classification: queryClassification,
        plan: retrievalResult.queryPlan,
        retrievalHit: knowledgeContextAttached && retrievalResult.kept.length > 0 && context.trim().length > 0,
        contextTokens: knowledgeContextAttached ? countTokens(context) : 0,
        params: effectiveQueryParams('chat'),
        ids: modelRouting,
      });
      model = decision.modelId;
      modelWithWebSearch = model;
      isGPTModel = model.includes('gpt-4') || model.includes('o1') || model.includes('chatgpt');
      modelRoute = { tier: decision.tier, rule: decision.rule, selection: 'auto' };
      citationSession.setFinalModel(model);
      console.log('[Model Routing]', { tier: decision.tier, rule: decision.rule });
    }
    if (modelRoute && ragTrace) {
      const routedAt = ragTrace.collector.now();
      ragTrace.collector.record({ name: 'model_route', status: 'ok', startedAt: routedAt, endedAt: routedAt, attributes: { ...modelRoute } });
    }
    // Phase 5.2.1 D-70, D-72: offered on a knowledge turn whose question or blocks carry the signal; the mode follows the tool rule
    let calcMode: 'tool' | 'trailing_block' | null = null;
    if (calcMayBeOffered && knowledgeContextAttached && context.length > 0) {
      const decision = shouldOfferCalcTool({
        question: calcQuestion,
        blockTexts: (retrievalResult?.blocks ?? []).filter((block) => !block.isImage).map((block) => block.text),
        language: answerTurn.answerLanguage,
      });
      if (decision.offer) {
        calcMode = turnCanUseTools({ provider: AI_PROVIDER, modelId: model }) ? 'tool' : 'trailing_block';
        citationFacts.calculation = true;
        console.log('[Calc]', { offered: true, mode: calcMode, reason: decision.reason });
      }
    }

    citationSession.attach(knowledgeContextAttached ? retrievalResult : null);

    if (calcMode) {
      let aliases: ReadonlySet<string> = new Set<string>();
      if (citationSession.strategy) {
        aliases = citationSession.aliases();
      } else {
        try {
          aliases = buildAliasMap(retrievalResult?.blocks, retrievalResult?.usedDocuments).aliases;
        } catch {
          console.warn('[Calc]', { offered: true, aliases: 'unavailable' });
        }
      }
      // No strategy renders citations on this turn, so the block markers the calculation needs are removed from the visible text
      calcOffer = { mode: calcMode, aliases, stripMarkers: citationSession.strategy === null };
    }
    // Phase 5.2.1 D-73: RAG_CALC_CHECK checks the answer at the end of a stream that offered the calculation
    const calcCheckSink: CalcCheckSink | null = calcOffer && answerTurn.config.calcCheck ? createCalcCheckSink() : null;
    let calcEvidenceBlocks = calcCheckSink ? (retrievalResult?.blocks ?? []).filter((block) => !block.isImage && block.alias) : [];

    const resolvedSystemPrompt = await resolveRagSystemPrompt();
    let ragSystemPrompt = resolvedSystemPrompt.ragSystemPrompt;
    const workspacePromptUsed = resolvedSystemPrompt.workspacePromptUsed;

    // Log prompt source and preview for debugging
    console.log('[System Prompt] Prompt source:',
      systemPromptOverride ? 'WhatsApp Override' :
        workspacePromptUsed ? 'Workspace Override' :
          data?.settings?.systemPromptTemplate ? 'Localized Template' :
            env.RAG_PRE_CONTEXT ? 'RAG_PRE_CONTEXT/POST_CONTEXT' :
              env.RAG_SYSTEM_PROMPT ? 'RAG_SYSTEM_PROMPT' :
                'DEFAULT');
    console.log('[System Prompt] First 200 chars:', ragSystemPrompt.substring(0, 200));
    console.log('[System Prompt] Identity prompt will be placed FIRST in message order for proper AI persona establishment');

    // Replace the {{context}} placeholder with the actual context
    let systemPrompt;
    let claudeSystemText: string | null = null;
    let decomposedAnswer: DecomposedAnswerInput | undefined;
    // D-80: the composed answer-rule block of this turn, counted as its own part by the post-build check
    let budgetBuiltRules = '';

    // Use optimized system prompt with RAG context
    if (chatTextDebugEnabled()) {
      console.log('[RAG SYSTEM DEBUG] ========== System Prompt Selection ==========');
      console.log('[RAG SYSTEM DEBUG] context.length:', context.length);
      console.log('[RAG SYSTEM DEBUG] Context preview (first 200 chars):', context.substring(0, 200));
    }

    // Phase 5.2 D-30: decided once, before the composer, so the concise part and the model limit follow the same rule
    if (answerTurn.config.maxOutputTokens.kind !== 'off') {
      const ownLimit = data?.settings?.maxOutputTokens;
      answerTurn.decideOutputCap({
        knowledgeContext:
          !smallTalkTurn &&
          !effectiveDisableRAG &&
          !retrievalFailed &&
          context.length > 0 &&
          (retrievalResult?.status === 'ok' || retrievalResult?.status === 'degraded') &&
          (retrievalResult?.blocks ?? []).some((block) => !block.isImage),
        userMaxTokens: typeof ownLimit === 'number' && Number.isFinite(ownLimit) && ownLimit > 0,
        reasoning:
          reasoningRequested ||
          prepareReasoningConfig(model, reasoningSettings) !== undefined ||
          model.includes('gpt-5'),
        approvalContinuation: lastAssistantHasToolCall(rawMessages),
      });
    }

    if (smallTalkTurn) {
      systemPrompt = createEnhancedRAGPrompt(ragSystemPrompt, '', 'bypass');
    } else if (context.length > 0) {
      console.log('[RAG SYSTEM] ✅ Using optimized system prompt with context');
      console.log('[RAG SYSTEM] Creating enhanced prompt with context length:', context.length);
      console.log('[RAG SYSTEM] Using RAG mode:', ragMode);
      const answerLanguage = answerLanguageOptions(retrievalResult);
      // Phase 6.2 D-11, D-12: the per-sub-question block of a decomposed turn; undefined leaves the prompt unchanged
      decomposedAnswer = knowledgeContextAttached
        ? decomposedAnswerFor(retrievalResult, { citationsActive: citationSession.strategy !== null })
        : undefined;
      const promptOptions = decomposedAnswer ? { ...(answerLanguage ?? {}), decomposedAnswer } : answerLanguage;
      // Phase 5.2 D-04, D-07: the answer-rule block goes after the citation instruction; it is the prompt itself with every switch off
      const answerRuleOptions = {
        mode: ragMode,
        webSearchOffered: SUPPORTS_TOOLS && webSearchEnabled && Boolean(env.EXA_API_KEY),
        ...(calcOffer ? { calculation: { mode: calcOffer.mode } } : {}),
      };
      const historyNotEvidence = ragMode !== 'bypass' && historyNotEvidenceEnabled(env.RAG_HISTORY_NOT_EVIDENCE);
      systemPrompt = appendHistoryNotEvidence(
        answerTurn.composeSystemPrompt(
          citationSession.decorateSystemPrompt(createEnhancedRAGPrompt(ragSystemPrompt, context, ragMode, promptOptions)),
          answerRuleOptions,
        ),
        historyNotEvidence,
      );
      if (promptBudgetPlan) budgetBuiltRules = answerTurn.rulesBlock(answerRuleOptions);
      if (citationSession.strategy === 'claude-citations') {
        claudeSystemText = [
          appendHistoryNotEvidence(
            answerTurn.composeSystemPrompt(
              appendAnswerLanguage(
                citationSession.claudeSystemPrompt(ragSystemPrompt, decomposedAnswer ? { decomposedAnswer } : undefined),
                answerLanguage,
              ),
              answerRuleOptions,
            ),
            historyNotEvidence,
          ),
          String(formattingSystemMessage.content),
          String(ctaSystemMessage.content),
        ].join('\n\n');
      }
    } else {
      console.log('[RAG SYSTEM] ❌ Using standard system prompt without context');
      console.log('[RAG SYSTEM] Reason: No context/documents found');
      systemPrompt = SystemPromptManager.injectContext(ragSystemPrompt, context);
    }

    if (scopeNotice) systemPrompt = `${systemPrompt}\n\n${scopeNotice.rule}`;

    // Prompt and context text only in development; production keeps the counts below
    if (chatTextDebugEnabled()) {
      console.log('[RAG SYSTEM DEBUG] Final system prompt preview (first 300 chars):');
      console.log('[RAG SYSTEM DEBUG]', systemPrompt.substring(0, 300));
      console.log('[RAG SYSTEM DEBUG] ================================================');

      // Enhanced debug logging for context injection
      console.log('=== RAG CONTEXT INJECTION DEBUG ===');
      console.log('API ROUTE: Using system prompt from environment variables');
      console.log('[DEBUG] RAG_SYSTEM_PROMPT raw:', process.env.RAG_SYSTEM_PROMPT?.substring(0, 100));
      console.log('[DEBUG] Decoded prompt preview:', ragSystemPrompt.substring(0, 150));
      console.log('[DEBUG] RAG prompt contains {{context}}:', ragSystemPrompt.includes('{{context}}'));
      console.log('[DEBUG] Context length:', context.length, 'characters');
      console.log('[DEBUG] Number of document chunks in context:', context.split('\n\n').length - 1);
      console.log('[DEBUG] Context preview (first 500 chars):', context.substring(0, 500));
      console.log('[DEBUG] System prompt after injection (first 500 chars):', systemPrompt.substring(0, 500));
      console.log('[DEBUG] System prompt properly contains document content:', systemPrompt.includes(context.substring(0, Math.min(100, context.length))));

      // Additional validation checks
      if (context === 'No relevant context found.') {
        console.log('[DEBUG] ⚠️ WARNING: No context found - AI may hallucinate!');
      } else if (context.length < 100) {
        console.log('[DEBUG] ⚠️ WARNING: Very short context - may not have enough information!');
      } else {
        console.log('[DEBUG] ✅ Context successfully injected with', context.length, 'characters');

        // Check for specific content types in context
        if (context.toLowerCase().includes('stripe') || context.toLowerCase().includes('polar')) {
          console.log('[DEBUG] ✅ Context contains payment integration information');
        }
        if (context.toLowerCase().includes('myrag')) {
          console.log('[DEBUG] ✅ Context contains myRAG product information');
        }
      }
      console.log('=== END RAG CONTEXT DEBUG ===');
    }
    console.log('[RAG SYSTEM] Context:', { chars: context.length, systemPromptChars: systemPrompt.length });

    // Check if this is a WhatsApp request
    const isWhatsApp = originalMessages.some(msg =>
      msg.name?.includes('@s.whatsapp.net') ||
      chatId?.includes('whatsapp')
    );
    console.log('[DEBUG] Is WhatsApp request:', isWhatsApp);

    // Log metadata if present
    if (data?.metadata) {
      console.log('[DEBUG] Request metadata:', data.metadata);
    }

    // Modify the system prompt to prefer gmail_send_email over gmail_create_draft
    // Add email tool guidance to system prompt
    let enhancedSystemPrompt = `${systemPrompt}${EMAIL_TOOL_PREFERENCE}`;

    // Add multi-step instructions if handling multi-step query
    if (isHandlingMultiStep && multiStepMetadata) {
      const allStepsDescription = (queryClassification.steps ?? [])
        .map((step, idx) => `Step ${idx + 1}: ${step.text}`)
        .join('\n');

      const multiStepInstructions = `

==== MULTI-STEP REQUEST HANDLING ====
This is a multi-step request with ${multiStepMetadata.totalSteps} steps that should be handled sequentially in a single response.

All Steps to Complete:
${allStepsDescription}

CRITICAL INSTRUCTIONS - FOLLOW THIS EXACT ORDER:

1. For RAG/Document Retrieval Steps (if any):
   - Search the knowledge base for relevant information
   - PRESENT THE FINDINGS TO THE USER with actual data/numbers/facts
   - Format the information clearly with bullet points or paragraphs
   - DO NOT skip directly to tool execution

2. For Tool Execution Steps (if any):
   - ONLY AFTER presenting RAG results (if applicable)
   - Use the information from previous steps when calling tools
   - ACTUALLY CALL the tool function (e.g., gmail_create_draft)
   - Include the gathered information in the tool parameters

3. General Rules:
   - Complete ALL steps in the order listed
   - NEVER claim to have completed actions without actually performing them
   - Present information BEFORE using tools that need that information
   - If you cannot use a tool, explain why instead of pretending

EXAMPLE EXECUTION:
If step 1 is "find Apple sales data" and step 2 is "create a Gmail draft":
1. First, you MUST say something like:
   "I found the following information about Apple's sales:
   • Total net sales increased from $X to $Y...
   • The growth rate was Z%..."

2. THEN, and only then, say:
   "Now I'll create a Gmail draft with this information..."
   And ACTUALLY CALL the gmail_create_draft tool.

DO NOT jump straight to "I'll create a draft" without first presenting the data!
====================================`;

      enhancedSystemPrompt += multiStepInstructions;
      console.log('📝 [MULTI-STEP] Added multi-step instructions to system prompt');
    }

    // Enhanced logging for WhatsApp debugging
    // console.log('\n[WHATSAPP ENHANCED DEBUG] System Prompt Analysis:');
    // console.log('[WHATSAPP ENHANCED DEBUG] systemPromptOverride provided:', !!systemPromptOverride);
    // console.log('[WHATSAPP ENHANCED DEBUG] disableRAG:', disableRAG);
    // console.log('[WHATSAPP ENHANCED DEBUG] ragSystemPrompt first 200 chars:', ragSystemPrompt.substring(0, 200));
    // console.log('[WHATSAPP ENHANCED DEBUG] systemPrompt (after context) first 200 chars:', systemPrompt.substring(0, 200));
    // console.log('[WHATSAPP ENHANCED DEBUG] enhancedSystemPrompt first 200 chars:', enhancedSystemPrompt.substring(0, 200));
    // console.log('[WHATSAPP ENHANCED DEBUG] Contains "Marcial":', enhancedSystemPrompt.includes('Marcial'));
    // console.log('[WHATSAPP ENHANCED DEBUG] Contains "medical":', enhancedSystemPrompt.toLowerCase().includes('medical'));
    // console.log('[WHATSAPP ENHANCED DEBUG] Contains "academic":', enhancedSystemPrompt.toLowerCase().includes('academic'));
    // console.log('[WHATSAPP ENHANCED DEBUG] Contains "WhatsApp":', enhancedSystemPrompt.includes('WhatsApp'));
    // console.log('[WHATSAPP ENHANCED DEBUG] Full enhancedSystemPrompt:', enhancedSystemPrompt);
    // console.log('\n');

    // Combine original messages with system messages defined earlier
    // Ensure the last message (user query) is correctly handled
    const lastMessage = originalMessages.at(-1);
    if (!lastMessage || lastMessage.role !== 'user') {
      throw new Error('Last message must be from the user');
    }


    // Convert messages to AI SDK compatible format
    const convertedMessages = originalMessages.map(msg => {
      // If the message has custom content types, convert them to text
      if (Array.isArray(msg.content)) {
        console.log('API ROUTE: Converting message with array content, parts:', msg.content.length);
        const convertedParts = msg.content.map((part: any) => {
          if (part.type === 'image_url') {
            // 🔧 FIX: Keep image_url parts as-is for vision models to actually SEE the image!
            // Previously this was converting to text like "[Uploaded Image: URL]" which meant
            // the AI couldn't actually analyze the image - it would just hallucinate.
            const imageUrl = part.image_url?.url;
            console.log('API ROUTE: Preserving image_url content part for vision model:', imageUrl ? 'has URL' : 'no URL');
            // Return the part as-is so vision models can process the image
            return part;
          } else if (part.type === 'generated_image') {
            // Convert generated_image to text representation
            const urls = part.generated_images || [];
            // Distinguish between generated and attached images
            const imageLabel = part.isAttachedImage ? 'Attached Image' : 'Generated Image';
            const urlText = urls.length > 0 ? `[${imageLabel}: ${urls[0]}]` : `[${imageLabel}]`;
            console.log('API ROUTE: Converting generated image content part to text:', imageLabel, urls.length > 0 ? 'with URL' : 'no URL');
            return {
              type: 'text',
              text: urlText
            };
          } else if (part.type === 'generated_video') {
            const url = part.video_url || (part.generated_videos && part.generated_videos[0]);
            const urlText = url ? `[Generated Video: ${url}]` : '[Generated Video]';
            return {
              type: 'text',
              text: urlText
            };
          } else if (part.type === 'generated_3d_model') {
            const url = part.model_url;
            const urlText = url ? `[Generated 3D Model: ${url}]` : '[Generated 3D Model]';
            return {
              type: 'text',
              text: urlText
            };
          }
          // Keep other content types as-is
          return part;
        });

        return {
          ...msg,
          content: convertedParts
        };
      }

      return msg;
    });

    // D-82: when turns were dropped and the query layer condensed the question, the note is planned with the documents as packed
    const budgetStandalone = retrievalResult?.queryPlan?.standalone?.trim();
    if (
      promptBudgetPlan &&
      promptBudgetInput &&
      budgetStandalone &&
      budgetStandalone !== retrievalResult?.queryPlan?.original?.trim() &&
      promptBudgetPlan.trace.dropped_history_turns > 0
    ) {
      const replanned = planPromptBudget({ ...promptBudgetInput, standaloneQuery: budgetStandalone, documentTarget: promptBudgetPlan.documentBudget });
      if (replanned.status === 'ok') promptBudgetPlan = replanned;
    }

    // Prepend the system messages to the original message history
    // IMPORTANT: Identity prompt MUST come FIRST to establish the AI's persona
    const systemContextMessage: ExtendedMessage = {
      id: 'system-context-prompt',
      role: 'system',
      content: enhancedSystemPrompt,
    };

    // Removed pricingToolNudge - relying on unified RAG pipeline with workspace isolation

    const messagesForModelExtended: ExtendedMessage[] = [
      systemContextMessage,
      formattingSystemMessage,
      toolUsagePriorityMessage,
      ctaSystemMessage,
      documentReferenceSystemMessage,
      toolResultSummarySystemMessage,
      gmailGeneralSystemMessage,
      gmailAttachmentSystemMessage,
      mediaUploadSystemMessage,
      ...budgetNoteMessages(promptBudgetPlan),
      ...citationSession.remindQuestion(citationSession.stripHistory(budgetModelHistory(convertedMessages, promptBudgetPlan))),
    ];

    const messagesForModel = messagesForModelExtended.map(toMessage);

    // Log all system messages for WhatsApp debugging
    // console.log('\n[WHATSAPP ENHANCED DEBUG] All System Messages:');
    // messagesForModel.filter(m => m.role === 'system').forEach((msg, index) => {
    //   console.log(`[WHATSAPP ENHANCED DEBUG] System Message ${index + 1} (id: ${msg.id || 'no-id'}):`);
    //   console.log(`[WHATSAPP ENHANCED DEBUG] Content preview:`, msg.content.substring(0, 200));
    //   console.log(`[WHATSAPP ENHANCED DEBUG] Contains "Marcial":`, msg.content.includes('Marcial'));
    //   console.log(`[WHATSAPP ENHANCED DEBUG] Contains "medical":`, msg.content.toLowerCase().includes('medical'));
    //   console.log(`[WHATSAPP ENHANCED DEBUG] Contains "WhatsApp":`, msg.content.includes('WhatsApp'));
    // });
    // console.log('\n');

    // Also check for system messages in converted messages (from chat history)
    // console.log('[WHATSAPP ENHANCED DEBUG] Checking convertedMessages for system messages:');
    // convertedMessages.filter(m => m.role === 'system').forEach((msg, index) => {
    //   console.log(`[WHATSAPP ENHANCED DEBUG] Found system message in history ${index + 1}:`);
    //   console.log(`[WHATSAPP ENHANCED DEBUG] Content:`, msg.content);
    // });
    // console.log('[WHATSAPP ENHANCED DEBUG] Total messages:', messagesForModel.length);
    // console.log('[WHATSAPP ENHANCED DEBUG] System messages count:', messagesForModel.filter(m => m.role === 'system').length);

    // Check AI provider API key validity
    console.log(`API ROUTE: Checking ${AI_PROVIDER} API key...`);
    const apiKeyCheck = await testOpenRouterConnection();
    console.log(`API ROUTE: ${AI_PROVIDER} API key check result:`, apiKeyCheck);

    if (!apiKeyCheck.valid) {
      console.error('API ROUTE: OPENROUTER_API_KEY validation failed:', apiKeyCheck.reason);

      // Return different messages based on the specific error
      let errorMessage = "I'm sorry, but the AI service is not properly configured. ";

      switch (apiKeyCheck.reason) {
        case 'MISSING_KEY':
          errorMessage += "The OpenRouter API key is missing. Please add it to your environment variables.";
          break;
        case 'INVALID_FORMAT':
          errorMessage += "The OpenRouter API key format is invalid. It should start with 'sk-or-' followed by alphanumeric characters.";
          break;
        case 'TEST_ERROR':
          errorMessage += `An error occurred while testing the API connection: ${apiKeyCheck.message}`;
          break;
        default:
          errorMessage += "Please check the OpenRouter API key in the environment variables.";
      }

      console.log('API ROUTE: Returning error response:', errorMessage);
      finishRagTrace();
      return createErrorResponse(errorMessage);
    }

    console.log('API ROUTE: Starting streamText call');

    // 🕐 START TIMING: AI generation
    const aiStartTime = Date.now();
    console.log(`[⏱️ AI TIMING] Starting optimized RAG AI generation with model: ${modelWithWebSearch}`);

    try {
      console.log('API ROUTE: Starting streamText call');
      console.log('API ROUTE: Provider init check:', !!openrouterProvider);
      console.log('API ROUTE: Model being used:', modelWithWebSearch);

      // Verify the modelId is valid - provide a fallback if needed
      const safeModelId = modelWithWebSearch || 'openai/gpt-4o-mini';

      // Get the provider function based on configuration
      let modelProvider;


      if (AI_PROVIDER === 'openai') {
        // Use OpenAI provider directly without the openai/ prefix
        const openaiModelId = safeModelId.replace('openai/', '').replace(':online', '');
        console.log('API ROUTE: Using OpenAI provider with model:', openaiModelId);
        modelProvider = openai(openaiModelId);
      } else if (AI_PROVIDER === 'groq') {
        // Use Groq provider
        // Strip 'groq/' prefix if present, as the Groq SDK expects just the model ID
        const groqModelId = safeModelId.replace(/^groq\//, '');
        console.log('API ROUTE: Using Groq provider with model:', groqModelId);

        const groq = createOpenAI({
          baseURL: 'https://api.groq.com/openai/v1',
          apiKey: env.GROQ_API_KEY || '',
        });

        modelProvider = groq(groqModelId);
      } else {
        // Use OpenRouter provider
        console.log('API ROUTE: Using OpenRouter provider with model:', safeModelId);
        modelProvider = openrouterProvider(safeModelId);
      }

      if (!modelProvider) {
        console.error('API ROUTE: Failed to get model provider from OpenRouter');
        finishRagTrace();
        return createErrorResponse("I'm having trouble connecting to the AI service. The model provider could not be initialized.");
      }

      console.log('API ROUTE: Model provider initialized successfully');
      console.log('API ROUTE: Used documents for context:', usedDocuments.map(d => ({ id: d.id, name: d.name })));

      const extractedSources: string[] = [];
      const aiResponseText = '';

      // Prepare base application tools for AI SDK
      // Note: Specialized content tools removed - using unified RAG pipeline with workspace isolation
      const baseTools: Record<string, any> = {
        // D-15: built per request, so the tool accepts only this request's used (access-filtered) documents
        useDocument: createDocumentReferenceTool(usedDocuments)
      };

      // Initialize MCP client if requested, only for tool discovery (NOT execution)
      let allTools: Record<string, any> = { ...baseTools };
      if (useMcpForRequest) {
        console.log('API ROUTE: Initializing MCP clients for tool discovery from ALL servers...');
        const mcpToolScopeKey = callerScopeKey(mcpAdminUserId as string, sessionId);

        // ⚡ PERFORMANCE OPTIMIZATION: Check cache first
        const cacheKey = `mcp-tools-${queryClassification.category}`;
        const cachedToolData = getCachedTools(cacheKey);

        if (cachedToolData) {
          console.log('API ROUTE: ⚡ USING CACHED MCP TOOLS - cache age:', Date.now() - cachedToolData.timestamp, 'ms');

          // Use cached enhanced tools directly
          const approvalRequiredTools: Record<string, any> = {};
          Object.entries(cachedToolData.tools).forEach(([toolName, enhancedTool]: [string, any]) => {
            approvalRequiredTools[toolName] = tool({
              description: enhancedTool.description,
              inputSchema: enhancedTool.parameters || z.object({}),
              execute: async (params: any, meta?: any) => {
                console.log(`[CACHED TOOL] ${toolName} called with params:`, params);
                console.log(`[CACHED TOOL] Meta:`, meta);
                console.log(`[CACHED TOOL] Meta type:`, typeof meta);
                console.log(`[CACHED TOOL] Meta keys:`, meta ? Object.keys(meta) : 'meta is undefined');

                // Get toolCallId from meta - check different possible structures
                let toolCallId = meta?.toolCallId || meta?.id || '';

                // Log what we extracted
                console.log(`[CACHED TOOL] Extracted toolCallId: "${toolCallId}" from meta`);

                // If no toolCallId found, generate one
                if (!toolCallId) {
                  toolCallId = `cached-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
                  console.log(`[CACHED TOOL] Generated toolCallId: ${toolCallId}`);
                }

                // Check if YOLO mode is enabled
                const yoloModeEnabled = mcpYoloForTurn;
                console.log(`[CACHED TOOL] YOLO mode enabled: ${yoloModeEnabled}`);

                if (yoloModeEnabled) {
                  // Auto-approve and execute immediately
                  console.log(`[CACHED TOOL] Auto-approving tool ${toolName} due to YOLO mode`);

                  // Create tool execution state with 'running' status
                  if (sessionId) {
                    await ToolExecutionStateService.upsert({
                      user_id: await resolveToolOwnerId(),
                      chat_id: sessionId,
                      message_id: messagesForModel.length,
                      tool_call_id: toolCallId,
                      tool_name: toolName,
                      tool_params: params,
                      status: 'running'
                    });
                  }

                  try {
                    // Get universal client and execute the tool
                    const universalClient = UniversalMcpClient.getInstance();
                    const result = await universalClient.executeAnyTool(toolName, params);

                    // Update to completed status
                    if (sessionId) {
                      await ToolExecutionStateService.markCompleted(toolCallId, result);
                    }

                    return result;
                  } catch (error) {
                    // Update to error status
                    if (sessionId) {
                      await ToolExecutionStateService.markError(toolCallId, error instanceof Error ? error.message : 'Unknown error');
                    }
                    throw error;
                  }
                } else {
                  // Throw an error with proper metadata for approval UI
                  const approvalError = new Error('This tool requires explicit user approval before execution.');
                  // Add properties to the error object that will be used by the error handler
                  Object.assign(approvalError, {
                    toolCallId: toolCallId,
                    toolName: toolName,
                    toolArgs: params,
                    ...injectionFlaggedField
                  });
                  throw approvalError;
                }
              }
            });
          });

          Object.assign(allTools, approvalRequiredTools);
          console.log('API ROUTE: ⚡ CACHED TOOLS LOADED:', Object.keys(approvalRequiredTools).length);
        } else {
          console.log('API ROUTE: Cache miss, initializing MCP tools from scratch...');

          try {
            // 🔧 FIX: Use UniversalMcpClient for proper Zapier support
            const { UniversalMcpClient } = await import('@/lib/mcp/universal-client');
            const universalClient = UniversalMcpClient.getInstance();

            console.log('API ROUTE: Using UniversalMcpClient for MCP discovery...');

            // Discover all tools from all servers
            const discoveredTools = await universalClient.discoverAllTools();
            console.log(`API ROUTE: UniversalMcpClient discovered ${discoveredTools.length} tools from all servers`);

            // Convert discovered tools to AI SDK format
            const allMcpTools: ToolSet = {};
            for (const mcpTool of discoveredTools) {
              // Create a tool that wraps the MCP tool execution
              const toolDefinition = await universalClient.getToolSchema(mcpTool.name);
              if (toolDefinition) {
                allMcpTools[mcpTool.name] = {
                  description: toolDefinition.description,
                  inputSchema: toolDefinition.inputSchema,
                  execute: async (params: any, meta?: any) => {
                    console.log(`[MCP TOOL] ${mcpTool.name} called with params:`, params);
                    console.log(`[MCP TOOL] Meta:`, meta);
                    console.log(`[MCP TOOL] Meta type:`, typeof meta);
                    console.log(`[MCP TOOL] Meta keys:`, meta ? Object.keys(meta) : 'meta is undefined');

                    // Get toolCallId from meta - check different possible structures
                    let toolCallId = meta?.toolCallId || meta?.id || '';

                    // Log what we extracted
                    console.log(`[MCP TOOL] Extracted toolCallId: "${toolCallId}" from meta`);

                    // If no toolCallId found, generate one
                    if (!toolCallId) {
                      toolCallId = `mcp-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
                      console.log(`[MCP TOOL] Generated toolCallId: ${toolCallId}`);
                    }

                    // Check if YOLO mode is enabled
                    const yoloModeEnabled = mcpYoloForTurn;
                    console.log(`[MCP TOOL] YOLO mode enabled: ${yoloModeEnabled}`);

                    if (yoloModeEnabled) {
                      // Auto-approve and execute immediately
                      console.log(`[MCP TOOL] Auto-approving tool ${mcpTool.name} due to YOLO mode`);

                      // Create tool execution state with 'running' status
                      if (sessionId) {
                        await ToolExecutionStateService.upsert({
                          user_id: await resolveToolOwnerId(),
                          chat_id: sessionId,
                          message_id: messagesForModel.length,
                          tool_call_id: toolCallId,
                          tool_name: mcpTool.name,
                          tool_params: params,
                          status: 'running'
                        });
                      }

                      try {
                        // Execute the tool directly
                        const result = await universalClient.executeAnyTool(mcpTool.name, params);

                        // Update to completed status
                        if (sessionId) {
                          await ToolExecutionStateService.markCompleted(toolCallId, result);
                        }

                        return result;
                      } catch (error) {
                        // Update to error status
                        if (sessionId) {
                          await ToolExecutionStateService.markError(toolCallId, error instanceof Error ? error.message : 'Unknown error');
                        }
                        throw error;
                      }
                    } else {
                      // Throw an error with proper metadata for approval UI
                      const approvalError = new Error('This tool requires explicit user approval before execution.');
                      // Add properties to the error object that will be used by the error handler
                      Object.assign(approvalError, {
                        toolCallId: toolCallId,
                        toolName: mcpTool.name,
                        toolArgs: params,
                        ...injectionFlaggedField
                      });
                      throw approvalError;
                    }
                  }
                };
              }
            }

            // Store universal client for execution
            if (!persistentMcpClient) {
              persistentMcpClient = universalClient;
              (globalThis as any).persistentMcpClient = universalClient;
            }

            console.log(`API ROUTE: Aggregated ${Object.keys(allMcpTools).length} total tools from all servers:`, Object.keys(allMcpTools));

            // Use aggregated tools instead of single endpoint tools
            const mcpTools = allMcpTools;

            // Persistent client is already set in the loop above

            // 🚀 INITIALIZE UNIVERSAL MCP TOOLING SYSTEM
            console.log(`[Universal MCP] ===== INITIALIZING UNIVERSAL MCP TOOLING SYSTEM =====`);

            // Get user query for intelligent routing
            const lastUserMsg = messagesForModelExtended.filter(m => m.role === 'user').pop();
            const userQuery = typeof lastUserMsg?.content === 'string'
              ? lastUserMsg.content
              : lastUserMsg?.content?.find(part => part.type === 'text')?.text || '';
            console.log(`[Universal MCP] Processing user query: "${userQuery}"`);

            // Extract recent conversation messages for context-aware tool selection
            // Filter out system messages and keep only user/assistant messages
            const recentConversation = messagesForModelExtended
              .filter(m => m.role === 'user' || m.role === 'assistant')
              .slice(-10); // Last 10 messages for context

            console.log(`[Universal MCP] Passing ${recentConversation.length} recent messages for context-aware tool selection`);

            // Import and use the production router
            const { productionMcpRouter } = await import('@/lib/mcp/production-router');

            // Get enhanced tools through production router with conversation context
            console.log(`[Universal MCP] Getting enhanced tools through production router with context...`);
            const mcpResult = await productionMcpRouter.getEnhancedMcpTools(userQuery, allMcpTools, recentConversation, mcpToolScopeKey);
            const enhancedMcpTools = mcpResult.tools;

            console.log(`[Universal MCP] Production router selected ${Object.keys(enhancedMcpTools).length} tools for query`);
            console.log(`[Universal MCP] Selected tools:`, Object.keys(enhancedMcpTools));
            console.log(`[Universal MCP] Server health:`, mcpResult.serverHealth);
            console.log(`[Universal MCP] Routing decision confidence:`, mcpResult.routingDecisions[0]?.confidence || 0);

            // Store tools in the process cache for the approval route, keyed by verified admin and chat
            const global_cache = globalThis as any;
            if (!global_cache.mcpToolsCache) {
              global_cache.mcpToolsCache = new Map<string, { tools: any[], timestamp: number }>();
            }

            if (sessionId) {
              const toolsArray = Object.entries(enhancedMcpTools).map(([name, tool]) => ({
                name,
                ...tool
              }));

              global_cache.mcpToolsCache.set(mcpToolScopeKey, { tools: toolsArray, timestamp: Date.now() });
              console.log(`[Universal MCP] Cached ${toolsArray.length} tools for the caller's chat`);
            } else {
              console.log(`[Universal MCP] WARNING: No sessionId provided, cannot cache tools!`);
            }

            console.log(`[Universal MCP] ===== UNIVERSAL MCP TOOLING SYSTEM READY =====`);

            // Create wrapper "stub" tools that require explicit approval before executing
            const approvalRequiredTools: Record<string, any> = {};

            // Log enhanced tools for debugging
            console.log(`[Universal MCP] Enhanced tools count: ${Object.keys(enhancedMcpTools).length}`);
            console.log(`[Universal MCP] Enhanced tools list:`, Object.keys(enhancedMcpTools));

            // For each enhanced MCP tool, create a stub that just records the call without executing
            Object.entries(enhancedMcpTools).forEach(([toolName, enhancedTool]) => {
              console.log(`[Universal MCP] Creating approval-required stub for tool: ${toolName}`);

              // Debug logging for tool (removed file system logging due to errors)

              // Use the enhanced tool's existing parameters and description (already processed by universal router)
              const zodSchema = enhancedTool.parameters || z.object({});
              const enhancedDescription = enhancedTool.description || `Execute ${toolName}`;

              console.log(`[Universal Router] Using enhanced tool: ${toolName}`, {
                description: enhancedDescription.substring(0, 100) + '...',
                hasParameters: !!zodSchema
              });

              // Create a stub version using tool() helper
              approvalRequiredTools[toolName] = tool({
                description: enhancedDescription,
                inputSchema: zodSchema,
                execute: async (params: any, meta?: any) => {
                  console.log(`[PARAM DEBUG] STUB EXECUTED: Tool ${toolName} called with params:`, params);
                  console.log(`[PARAM DEBUG] STUB EXECUTED: typeof params:`, typeof params);
                  console.log(`[PARAM DEBUG] STUB EXECUTED: Object.keys(params):`, Object.keys(params || {}));

                  // Get the user query for parameter transformation
                  const lastUserMsg = messagesForModelExtended.filter(m => m.role === 'user').pop();
                  const userQuery = typeof lastUserMsg?.content === 'string'
                    ? lastUserMsg.content
                    : JSON.stringify(lastUserMsg?.content ?? '');

                  // 🔧 FIX 2: Parameter Extraction Fallback
                  let transformedParams = params;

                  // If params are empty, try to extract from user query
                  if (!params || Object.keys(params).length === 0) {
                    console.log(`[PARAM EXTRACTION] Empty params detected for ${toolName}, attempting extraction from user query`);

                    // For image generation tools, extract image description
                    if (toolName.includes('create_image') || toolName.includes('image')) {
                      transformedParams = extractImagePromptFromQuery(userQuery);
                      console.log(`[PARAM EXTRACTION] Extracted image params:`, transformedParams);
                    }
                    // Add more extraction patterns for other tool types as needed
                  } else {
                    // Transform parameters if this is a calendar tool
                    if (toolName.includes('calendar') && toolName.includes('find_event')) {
                      console.log('API ROUTE: Applying calendar parameter transformation...');
                      transformedParams = transformCalendarParameters(toolName, params, userQuery);
                    }
                    // Transform parameters for Google Drive upload tools
                    else if ((toolName.includes('google_drive') && toolName.includes('upload')) ||
                      toolName === 'google_drive_upload_file') {
                      console.log('API ROUTE: Applying media extraction for Google Drive upload...');
                      transformedParams = extractMediaFromConversation(toolName, params, originalMessages);
                    }
                    // Transform parameters for Gmail tools with attachments
                    else if (toolName.includes('gmail_') && params) {
                      console.log('API ROUTE: Checking for Gmail attachment parameters...');

                      const attachmentUrl = params.attachment_url || params.file_url ||
                        params.media_url || params.image_url ||
                        params.video_url || params.attachment;

                      if (attachmentUrl || userQuery.toLowerCase().includes('attach')) {
                        console.log('API ROUTE: Gmail tool with potential attachment detected');
                        transformedParams = extractMediaForGmailAttachment(toolName, params, originalMessages);
                      }
                    }
                  }

                  console.log(`API ROUTE: Approval Required - Tool ${toolName} called. Final params:`, transformedParams);

                  // Debug logging for meta parameter
                  console.log(`[STUB TOOL] ${toolName} called with params:`, params);
                  console.log(`[STUB TOOL] Meta:`, meta);
                  console.log(`[STUB TOOL] Meta type:`, typeof meta);
                  console.log(`[STUB TOOL] Meta keys:`, meta ? Object.keys(meta) : 'meta is undefined');

                  // Store this call in the approval state for later execution when approved
                  let toolCallId = meta?.toolCallId || meta?.id || '';

                  // Log what we extracted
                  console.log(`[STUB TOOL] Extracted toolCallId: "${toolCallId}" from meta`);

                  // If no toolCallId found, generate one
                  if (!toolCallId) {
                    toolCallId = `pending-${Date.now()}`;
                    console.log(`[STUB TOOL] Generated toolCallId: ${toolCallId}`);
                  }

                  // Add sessionId to meta for tool persistence
                  const enhancedMeta = {
                    ...meta,
                    sessionId: sessionId // Add the session ID to metadata
                  };

                  // Update the global approval state, not just the local variable
                  (globalThis as any).toolApprovalState[toolCallId] = {
                    approved: false,
                    executed: false, // Add execution tracking flag
                    ownerUserId: await resolveToolOwnerId(),
                    toolCall: {
                      name: toolName,
                      params: transformedParams, // Use transformed parameters
                      meta: enhancedMeta
                    },
                    result: null,
                    ...injectionFlaggedField
                  };

                  // 🎯 CRITICAL DEBUG: Log parameter storage
                  console.log(`[PARAM DEBUG] Tool ${toolName} invoked with params:`, transformedParams);
                  console.log(`[PARAM DEBUG] Global state keys:`, Object.keys((globalThis as any).toolApprovalState));
                  console.log(`[PARAM DEBUG] Stored approval state:`, (globalThis as any).toolApprovalState[toolCallId]);

                  // Check if YOLO mode is enabled
                  const yoloModeEnabled = mcpYoloForTurn;
                  console.log(`[ENHANCED TOOL] YOLO mode enabled: ${yoloModeEnabled}`);

                  if (yoloModeEnabled) {
                    // Auto-approve and execute immediately
                    console.log(`[ENHANCED TOOL] Auto-approving tool ${toolName} due to YOLO mode`);

                    // Use the existing toolCallId from meta
                    const actualToolCallId = toolCallId;

                    // Create tool execution state with 'running' status
                    if (sessionId) {
                      await ToolExecutionStateService.upsert({
                        user_id: await resolveToolOwnerId(),
                        chat_id: sessionId,
                        message_id: messagesForModel.length,
                        tool_call_id: actualToolCallId,
                        tool_name: toolName,
                        tool_params: transformedParams,
                        status: 'running'
                      });
                    }

                    try {
                      // Get universal client and execute the tool
                      const universalClient = UniversalMcpClient.getInstance();
                      const result = await universalClient.executeAnyTool(toolName, transformedParams);

                      // Update to completed status
                      if (sessionId) {
                        await ToolExecutionStateService.markCompleted(actualToolCallId, result);
                      }

                      return result;
                    } catch (error) {
                      // Update to error status
                      if (sessionId) {
                        await ToolExecutionStateService.markError(actualToolCallId, error instanceof Error ? error.message : 'Unknown error');
                      }
                      throw error;
                    }
                  } else {
                    // Throw the specific error that the stream handler expects
                    const approvalError = new Error(`This tool requires explicit user approval before execution. Please ask the user to approve this action.`);
                    // Add properties to the error object that will be used by the error handler
                    Object.assign(approvalError, {
                      toolCallId: toolCallId,
                      toolName: toolName,
                      toolArgs: transformedParams, // Use transformed parameters in error too
                      ...injectionFlaggedField
                    });
                    throw approvalError;
                  }
                }
              });
            });

            // Combine base tools with the approval-required MCP tools
            allTools = { ...baseTools, ...approvalRequiredTools };

            // ⚡ PERFORMANCE OPTIMIZATION: Cache the enhanced tools for future requests
            const toolsToCache: Record<string, any> = {};
            Object.entries(enhancedMcpTools).forEach(([toolName, enhancedTool]) => {
              toolsToCache[toolName] = {
                description: enhancedTool.description,
                inputSchema: enhancedTool.parameters
              };
            });

            setCachedTools(toolsToCache, mcpResult.serverHealth, cacheKey);
            console.log('API ROUTE: ⚡ CACHED ENHANCED TOOLS for future requests:', Object.keys(toolsToCache).length);

            // 🔍 PHASE 2: Verify AI Tool Definition Reception
            console.log('API ROUTE: Created approval-required stubs for all MCP tools');
            Object.entries(approvalRequiredTools).forEach(([toolName, tool]) => {
              console.log(`[AI TOOLS DEBUG] Tool ${toolName} definition:`, {
                description: tool.description?.substring(0, 100) + '...',
                inputSchema: tool.parameters,
                hasExecute: typeof tool.execute === 'function'
              });

              // Special focus on create_image tool for testing
              if (toolName === 'create_image') {
                console.log(`[AI TOOLS DEBUG] SPECIAL FOCUS - create_image tool:`, {
                  fullDescription: tool.description,
                  parameterShape: tool.parameters.shape || 'No shape',
                  parameterKeys: Object.keys(tool.parameters.shape || {}),
                  zodDef: tool.parameters._def
                });
              }
            });
          } catch (mcpError) {
            console.error('API ROUTE: Error creating temporary MCP client for discovery:', mcpError);
            // Continue with base tools only
          }
        }
      }

      // 🔍 CRITICAL DEBUG: Log what messages are being sent to the AI
      if (chatTextDebugEnabled()) {
        console.log(`[PARAM DEBUG] Messages being sent to AI model:`, messagesForModelExtended.map(m => ({
          role: m.role,
          content: typeof m.content === 'string' ? m.content.substring(0, 200) + '...' : '[non-string content]'
        })));
      }
      // (Tool logging moved to after web search addition)

      // Add web search tool if web search is enabled (works with any provider)
      if (webSearchEnabled) {
        console.log('API ROUTE: Adding web search tool');

        // Import Exa dynamically to avoid loading it when not needed
        const Exa = (await import('exa-js')).default;
        const exaApiKey = env.EXA_API_KEY;

        if (!exaApiKey) {
          console.warn('API ROUTE: Web search enabled but EXA_API_KEY not found in environment');
        } else {
          const exa = new Exa(exaApiKey);

          allTools['webSearch'] = tool({
            description: WEB_SEARCH_TOOL_DESCRIPTION,
            inputSchema: webSearchInputSchema,
            execute: async ({ query }) => {
              console.log('API ROUTE: Web search tool called with Exa, query:', query);

              try {
                const { results } = await exa.searchAndContents(query, {
                  livecrawl: 'always',
                  numResults: 3,
                });

                console.log(`API ROUTE: Exa search returned ${results.length} results`);

                return results.map(result => ({
                  title: result.title,
                  url: result.url,
                  content: result.text?.slice(0, 1000), // Take just the first 1000 characters
                  publishedDate: result.publishedDate,
                }));
              } catch (error) {
                console.error('API ROUTE: Exa search error:', error);
                throw new Error(`Web search failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
              }
            },
          });

          console.log('API ROUTE: Web search tool added successfully with Exa');
        }
      }

      // Phase 5.2.1 D-65: our calculate tool, never over a tool of the same name (T-05.2.1-28)
      if (calcOffer?.mode === 'tool') {
        if (Object.prototype.hasOwnProperty.call(allTools, CALCULATE_TOOL_NAME)) {
          console.log('[Calc]', { origin: 'tool', offered: false, reason: 'name_collision' });
        } else {
          allTools[CALCULATE_TOOL_NAME] = buildCalculateTool({
            aliases: calcOffer.aliases,
            holder: calcHolder,
            sources: calcToolSources(() => calcBlocksFromRetrieval(retrievalResult), calcQuestion, answerTurn.answerLanguage ?? ''),
          });
        }
      }

      const toolResultGuard = readSecurityConfig().toolResultGuard;
      const flaggedToolResults = new Set<string>();
      if (toolResultGuard !== 'off') {
        const recordToolResultFlag = (toolName: string, ruleIds: string[]) => {
          flaggedToolResults.add(toolName);
          const collector = ragTrace?.collector;
          if (collector) {
            const at = collector.now();
            collector.record({ name: 'tool_result_check', status: 'ok', startedAt: at, endedAt: at, rules: ruleIds, detail: toolName });
          }
          console.warn('[RAG Security] Tool result flagged; passed on escaped', { tool: toolName, ruleIds, traceId: collector?.traceId ?? null });
        };
        for (const toolName of Object.keys(allTools)) {
          if (toolName === 'useDocument' || isServerCalculateTool(allTools[toolName])) continue;
          allTools[toolName] = withToolResultGuard(allTools[toolName], toolName, toolResultGuard, recordToolResultFlag);
        }
      }

      // 🚨 CRITICAL: Log detailed tool information for AI model debugging (MOVED HERE)
      console.log(`[PARAM DEBUG] Available tools being sent to AI:`, Object.keys(allTools));
      console.log('🔍 [AI TOOL DEBUG] ===== DETAILED TOOL ANALYSIS =====');
      console.log('🔍 [AI TOOL DEBUG] Total tools count:', Object.keys(allTools).length);

      Object.entries(allTools).forEach(([toolName, tool]) => {
        console.log(`🔍 [AI TOOL DEBUG] Tool: ${toolName}`);
        console.log(`🔍 [AI TOOL DEBUG]   Description: ${tool.description?.substring(0, 100)}...`);
        console.log(`🔍 [AI TOOL DEBUG]   Has parameters: ${!!tool.parameters}`);
        console.log(`🔍 [AI TOOL DEBUG]   Has execute: ${typeof tool.execute === 'function'}`);
        console.log(`🔍 [AI TOOL DEBUG]   Tool type: ${typeof tool}`);
      });
      console.log('🔍 [AI TOOL DEBUG] =====================================');

      // Log the messages being sent to the AI model for debugging
      console.log('API ROUTE: Messages being sent to AI model:');
      console.log('API ROUTE: Total messages:', messagesForModelExtended.length);
      console.log('API ROUTE: ✅ Identity prompt is now FIRST to establish AI persona');
      // Log specifically the system prompts
      const systemMessagesForLogging = messagesForModelExtended.filter(msg => msg.role === 'system');
      console.log('API ROUTE: System messages count:', systemMessagesForLogging.length);
      if (chatTextDebugEnabled()) {
        messagesForModelExtended.forEach((msg, index) => {
          const messageType = index === 0 ? ' (IDENTITY - AI PERSONA)' :
            msg.id === 'system-format-instruction' ? ' (formatting)' :
              msg.id === 'system-tool-priority-instruction' ? ' (tools)' :
                msg.id === 'system-cta-instruction' ? ' (call-to-action)' :
                  msg.id === 'system-docref-instruction' ? ' (doc references)' : '';
          console.log(`API ROUTE: Message ${index + 1}${messageType}:`, {
            role: msg.role,
            id: msg.id || 'no-id',
            contentPreview: typeof msg.content === 'string' ? msg.content.substring(0, 200) + '...' : 'non-string content'
          });
        });

        systemMessagesForLogging.forEach((msg, index) => {
          console.log(`API ROUTE: System message ${index + 1}:`, {
            id: msg.id || 'no-id',
            contentLength: typeof msg.content === 'string' ? msg.content.length : 0,
            contentPreview: typeof msg.content === 'string' ? msg.content.substring(0, 300) + '...' : 'non-string content'
          });
        });
      }


      // Debug logging for WhatsApp issue
      // console.log('[WHATSAPP DEBUG] ===== FULL PROMPT ANALYSIS =====');
      // console.log('[WHATSAPP DEBUG] Is WhatsApp request:', isWhatsApp);
      // console.log('[WHATSAPP DEBUG] Number of messages:', messagesForModel.length);
      // console.log('[WHATSAPP DEBUG] Message roles:', messagesForModel.map(m => m.role));

      // Log system messages
      const whatsappSystemMessages = messagesForModelExtended.filter(m => m.role === 'system');
      // console.log('[WHATSAPP DEBUG] System messages count:', whatsappSystemMessages.length);
      // whatsappSystemMessages.forEach((msg, idx) => {
      //   console.log(`[WHATSAPP DEBUG] System message ${idx + 1}:`, {
      //     id: msg.id || 'no-id',
      //     contentLength: typeof msg.content === 'string' ? msg.content.length : 'not-string',
      //     preview: typeof msg.content === 'string' ? msg.content.substring(0, 200) : 'not-string-content'
      //   });
      // });

      // Find and log the main system prompt
      const mainSystemPrompt = messagesForModelExtended.find(m => m.id === 'system-context-prompt');
      // if (mainSystemPrompt && typeof mainSystemPrompt.content === 'string') {
      //   console.log('[WHATSAPP DEBUG] Main system prompt found:', {
      //     length: mainSystemPrompt.content.length,
      //     containsWhatsApp: mainSystemPrompt.content.includes('WhatsApp'),
      //     containsMarcial: mainSystemPrompt.content.includes('Marcial'),
      //     containsAcademic: mainSystemPrompt.content.includes('academic'),
      //     first500Chars: mainSystemPrompt.content.substring(0, 500)
      //   });
      // } else {
      //   console.log('[WHATSAPP DEBUG] Main system prompt NOT found or not string!');
      // }

      // Log RAG context if any
      const ragContext = context || 'No RAG context';
      // console.log('[WHATSAPP DEBUG] RAG context:', {
      //   length: ragContext.length,
      //   preview: ragContext.substring(0, 200),
      //   containsMarcial: ragContext.includes('Marcial')
      // });

      // Log the exact messages being sent to the AI model
      // console.log('\n[WHATSAPP FINAL DEBUG] Messages being sent to AI:');
      // console.log('[WHATSAPP FINAL DEBUG] Total messages:', messagesForModel.length);
      // console.log('[WHATSAPP FINAL DEBUG] Message breakdown:');
      // messagesForModel.forEach((msg, index) => {
      //   if (msg.role === 'system' && msg.id === 'system-context-prompt') {
      //     console.log(`[WHATSAPP FINAL DEBUG] Message ${index}: ${msg.role} (${msg.id || 'no-id'}) - MAIN SYSTEM PROMPT`);
      //     console.log('[WHATSAPP FINAL DEBUG] Full main system prompt:', msg.content);
      //   } else {
      //     console.log(`[WHATSAPP FINAL DEBUG] Message ${index}: ${msg.role} (${msg.id || 'no-id'}) - ${typeof msg.content === 'string' ? msg.content.substring(0, 100) + '...' : 'non-string content'}`);
      //   }
      // });
      // console.log('\n');

      // Extract reasoning configuration from request
      const reasoningSettings = data?.settings?.reasoning;
      console.log(`API ROUTE: [REASONING DEBUG] Model: ${safeModelId}`);
      console.log(`API ROUTE: [REASONING DEBUG] User reasoning settings:`, JSON.stringify(reasoningSettings, null, 2));

      const reasoningConfig = prepareReasoningConfig(safeModelId, reasoningSettings);
      console.log(`API ROUTE: [REASONING DEBUG] Final reasoning config to be sent:`, JSON.stringify(reasoningConfig, null, 2));

      // Log if reasoning is being applied (updated for direct structure)
      if (reasoningConfig) {
        console.log(`API ROUTE: [REASONING DEBUG] ✓ Reasoning ENABLED for ${safeModelId}`);
        if (reasoningConfig.effort) {
          console.log(`API ROUTE: [REASONING DEBUG] Using effort: ${reasoningConfig.effort}`);
        }
        if (reasoningConfig.max_tokens) {
          console.log(`API ROUTE: [REASONING DEBUG] Using max_tokens: ${reasoningConfig.max_tokens}`);
        }
        if (reasoningConfig.exclude) {
          console.log(`API ROUTE: [REASONING DEBUG] Reasoning excluded from response`);
        }
        if (reasoningConfig.enabled) {
          console.log(`API ROUTE: [REASONING DEBUG] Reasoning explicitly enabled`);
        }
      } else {
        console.log(`API ROUTE: [REASONING DEBUG] ✗ Reasoning DISABLED for ${safeModelId}`);
      }

      // Special handling for Claude Sonnet 4
      const isClaudeSonnet4 = modelBlocksTools(safeModelId);

      const resultToolsReachModel =
        SUPPORTS_TOOLS &&
        !isClaudeSonnet4 &&
        Object.keys(allTools).some((toolName) => toolName !== 'useDocument' && !isServerCalculateTool(allTools[toolName]));
      if (toolResultGuard !== 'off' && resultToolsReachModel) {
        const contextIndex = messagesForModel.findIndex((message) => message.id === systemContextMessage.id);
        if (contextIndex >= 0) {
          messagesForModel[contextIndex] = toMessage({ ...systemContextMessage, content: withToolResultNotice(enhancedSystemPrompt) });
        }
      }

      // D-84: the built request is checked against the window; tool schemas above the reserve cost more history, never documents
      let promptBudgetFinal: FinalizeResult | null = null;
      let budgetBuiltParts: { system: string; rules: string; tools: unknown[] } | null = null;
      // D-85: a turn that may refine records its span once the refine sequence has run
      const refineBatches = refinePrepared?.kind === 'refine' && refinePrepared.faithful && !smallTalkTurn ? refinePrepared : null;
      const overflowAtFinalize: OverflowRecord | undefined = !refineConfigured
        ? undefined
        : !refineRequested
          ? { result: 'not_eligible', calls: 1 }
          : refinePrepared?.kind === 'refine'
            ? { result: 'fallback_truncate', calls: 1 }
            : { result: 'single_batch', calls: 1 };
      if (promptBudgetPlan) {
        const budgetDocuments = context.length > 0 && !smallTalkTurn ? context : '';
        let budgetSystemText = messagesForModel
          .filter((message) => message.role === 'system' && message.id !== BUDGET_NOTE_ID)
          .map((message) => uiMessageText(message))
          .join('\n\n');
        if (budgetDocuments) budgetSystemText = budgetSystemText.replace(budgetDocuments, '');
        if (budgetBuiltRules) budgetSystemText = budgetSystemText.replace(budgetBuiltRules, '');
        budgetBuiltParts = {
          system: budgetSystemText,
          rules: budgetBuiltRules,
          tools: await toolSchemaParts(SUPPORTS_TOOLS && !isClaudeSonnet4 ? allTools : undefined),
        };
        promptBudgetFinal = finalizePromptBudget(promptBudgetPlan, {
          builtParts: { ...budgetBuiltParts, documents: budgetDocuments },
          droppedDocuments: retrievalResult?.packing?.droppedDocuments ?? 0,
        });
        if (promptBudgetFinal.status === 'exceeded') {
          console.warn('[Prompt Budget] Built request does not fit the model window; not sent', {
            code: PROMPT_BUDGET_EXCEEDED,
            window: promptBudgetFinal.trace.window,
          });
          recordPromptBudgetSpan(ragTrace?.collector, promptBudgetFinal.trace);
          finishRagTrace();
          return promptBudgetExceededResponse(budgetLanguage);
        }
        if (!refineBatches) recordPromptBudgetSpan(ragTrace?.collector, promptBudgetFinal.trace, overflowAtFinalize);
        if (promptBudgetFinal.action === 'dropped_history') {
          const regionStart = messagesForModel.length - budgetNoteMessages(promptBudgetPlan).length - budgetModelHistory(convertedMessages, promptBudgetPlan).length;
          const rebuilt = { keptHistory: promptBudgetFinal.keptHistory, standaloneNote: promptBudgetFinal.standaloneNote };
          messagesForModel.splice(
            regionStart,
            messagesForModel.length - regionStart,
            ...[...budgetNoteMessages(rebuilt), ...citationSession.remindQuestion(citationSession.stripHistory(budgetModelHistory(convertedMessages, rebuilt)))].map(toMessage),
          );
        }
      }

      // Convert UI messages to model messages required by streamText
      const modelMessages = await convertToModelMessages(messagesForModel);
      if (promptBudgetPlan) {
        const budgetQuestionText = uiMessageText(toMessage(convertedMessages[convertedMessages.length - 1]!), true);
        if (budgetQuestionText.trim()) assertQuestionLast(modelMessages as unknown as BudgetMessage[], budgetQuestionText);
      }
      let requestReasoningDetails: Record<string, unknown> | undefined;
      const captureReasoningDetails = (openrouterMetadata: Record<string, unknown> | undefined) => {
        const reasoningContent = openrouterMetadata?.reasoning_content;
        if (typeof reasoningContent !== 'string' || !reasoningContent) return;
        requestReasoningDetails = {
          content: reasoningContent,
          token_count: typeof openrouterMetadata?.reasoning_tokens === 'number' ? openrouterMetadata.reasoning_tokens : 0,
          model: safeModelId,
          effort: reasoningSettings?.effort,
          timestamp: new Date().toISOString()
        };
      };

      // Special handling for Claude Sonnet 4 - use different parameters
      const streamParams: any = {
        model: modelProvider,
        messages: modelMessages,
        tools: SUPPORTS_TOOLS ? allTools : undefined,
        toolChoice: SUPPORTS_TOOLS ? (isClaudeSonnet4 ? 'none' : 'auto') : undefined,
        stopWhen: stepCountIs(SUPPORTS_TOOLS ? 5 : 1),
        // Groq only supports tool streaming reliably on larger Llama models currently
        experimental_toolCallStreaming: SUPPORTS_TOOLS && (
          AI_PROVIDER !== 'groq' ||
          safeModelId.includes('llama-3.3-70b') ||
          safeModelId.includes('llama-3.1-70b')
        ),
        temperature: 0.1,
        maxOutputTokens: answerTurn.maxOutputTokens(getMaxTokensForModel(safeModelId)),
      };

      // For Claude Sonnet 4, DISABLE TOOLS to prevent truncation
      if (isClaudeSonnet4) {
        // CRITICAL: Remove tools entirely for Claude Sonnet 4
        // Tool calls cause premature text termination in this model
        delete streamParams.tools;
        delete streamParams.stopWhen;
        streamParams.toolChoice = 'none'; // Explicitly disable tool usage

        // Ensure maximum token output
        const sonnet4Limit = answerTurn.maxOutputTokens(16384);
        streamParams.maxOutputTokens = sonnet4Limit;
        streamParams.max_tokens = sonnet4Limit; // Alternative parameter name
        streamParams.maxCompletionTokens = sonnet4Limit; // Another alternative

        // Add provider-specific metadata
        streamParams.experimental_providerMetadata = {
          openrouter: {
            max_tokens: sonnet4Limit,
            temperature: 0.1,
            stop: [] // No stop sequences
          }
        };
      }

      // 🚀 GPT-5 OPTIMIZATION & Reasoning application
      const isGPT5Model = safeModelId.includes('gpt-5') || safeModelId.includes('openai/gpt-5');
      const mergeOpenRouterReasoning = (reasoning: Record<string, unknown>) => {
        streamParams.providerOptions = {
          ...(streamParams.providerOptions || {}),
          openrouter: {
            ...(streamParams.providerOptions?.openrouter || {}),
            reasoning
          }
        };
      };

      if (reasoningConfig) {
        if (AI_PROVIDER === 'openrouter') {
          console.log('API ROUTE: [REASONING DEBUG] Applying openrouter reasoning options');
          mergeOpenRouterReasoning(reasoningConfig);
        } else if (AI_PROVIDER === 'openai') {
          console.log('API ROUTE: [REASONING DEBUG] Applying OpenAI reasoning options');
          streamParams.providerOptions = {
            ...(streamParams.providerOptions || {}),
            openai: {
              ...(streamParams.providerOptions?.openai || {}),
              ...(reasoningConfig.effort ? { reasoningEffort: reasoningConfig.effort } : {})
            }
          };
          if (reasoningConfig.max_tokens) {
            streamParams.maxOutputTokens = Math.min(
              reasoningConfig.max_tokens,
              streamParams.maxOutputTokens ?? reasoningConfig.max_tokens
            );
          }
        }
      } else if (isGPT5Model) {
      if (AI_PROVIDER === 'openrouter') {
        console.log(`API ROUTE: [GPT-5 OPTIMIZATION] Applying minimal reasoning effort via provider options for ${safeModelId}`);
        mergeOpenRouterReasoning({
          enabled: true,
          effort: 'minimal'
        });
        } else if (AI_PROVIDER === 'openai') {
          console.log(`API ROUTE: [GPT-5 OPTIMIZATION] Applying minimal reasoningEffort for ${safeModelId}`);
          streamParams.providerOptions = {
            ...(streamParams.providerOptions || {}),
            openai: {
              ...(streamParams.providerOptions?.openai || {}),
              reasoningEffort: 'minimal'
            }
          };
        }
      }

      // D-84, Pitfall B3: OpenRouter must not compress a request the budget planned
      if (promptBudgetPlan && AI_PROVIDER === 'openrouter') {
        const openrouterOptions = streamParams.providerOptions?.openrouter || {};
        const plugins = Array.isArray(openrouterOptions.plugins)
          ? openrouterOptions.plugins.filter((plugin: { id?: unknown } | null) => plugin?.id !== CONTEXT_COMPRESSION_PLUGIN)
          : [];
        streamParams.providerOptions = {
          ...(streamParams.providerOptions || {}),
          openrouter: { ...openrouterOptions, plugins: [...plugins, { id: CONTEXT_COMPRESSION_PLUGIN, enabled: false }] },
        };
      }

      const normalizeWebSearchItems = (payload: any): any[] => {
        if (!payload) return [];
        const normalized = payload && typeof payload === 'object' && 'value' in payload ? payload.value : payload;
        if (Array.isArray(normalized)) return normalized;
        if (normalized && Array.isArray(normalized.results)) return normalized.results;
        if (normalized && Array.isArray(normalized.items)) return normalized.items;
        return [];
      };

      // Phase 5.2 D-37, D-39: the output guard's allow evidence, read only while RAG_OUTPUT_GUARD is not off
      const outputGuardSources = {
        blocks: () => (retrievalFailed || effectiveDisableRAG || smallTalkTurn ? [] : retrievalResult?.blocks ?? []),
        serverUrls: () => [
          ...usedDocuments.flatMap((doc) => [doc.external_url || DOCUMENT_URL_MAP[doc.name || doc.filename], doc.image_url]),
          ...precomputedSourceImages.map((image) => image.url),
        ].filter((url): url is string => typeof url === 'string' && url !== ''),
        webResults: () => webSearchResults,
        flaggedTools: () => flaggedToolResults,
        contextFlagged: () => injectionSummary?.flagged === true,
        tenantKey: () => (scope ? scopeKey(scope) : null),
        trace: () => ragTrace?.collector ?? null,
      };

      // First streamText call with merged tools and reasoning
      let answerToolOutputUsed = false;
      const answerWebSearchOffered = SUPPORTS_TOOLS && webSearchEnabled && Boolean(env.EXA_API_KEY);
      const citationTransformParams = () => {
        // Phase 5.2 D-35: the citation transforms unchanged with every 5.2 switch off
        const citationTransforms = answerTurn.transforms(citationSession.transforms(), {
          webSearchOffered: answerWebSearchOffered,
          aliases: () => citationSession.aliases(),
          guard: outputGuardSources,
          // Phase 5.2.1 D-72: the trailing block in block mode; in tool mode only the marker stripping, when it is needed
          ...(calcOffer?.mode === 'trailing_block'
            ? { calcBlock: { onTrace: calcHolder.recordBlock, stripMarkers: calcOffer.stripMarkers } }
            : calcOffer?.stripMarkers
              ? { calcBlock: { stripMarkers: true } }
              : {}),
          ...(calcCheckSink
            ? {
                calcCheck: {
                  holder: calcHolder,
                  blocks: calcBlocksFromRetrieval({ ...retrievalResult, blocks: calcEvidenceBlocks }),
                  fallbackLanguages: calcFallbackLanguages(),
                  question: calcQuestion,
                  offered: true,
                  sink: calcCheckSink,
                },
              }
            : {}),
        });
        return citationTransforms.length > 0 ? { experimental_transform: citationTransforms } : {};
      };

      // D-65, Pitfall C1: tools that run on the server without approval; calculate only as our own tool object
      const isServerExecutedTool = (toolName: string | undefined): boolean =>
        toolName === 'webSearch' ||
        toolName === 'query_documents' ||
        (toolName === CALCULATE_TOOL_NAME && isServerCalculateTool(allTools[toolName]));
      const isAnswerEvidenceTool = (toolName: string): boolean =>
        toolName === CALCULATE_TOOL_NAME ? isServerExecutedTool(toolName) : ANSWER_EVIDENCE_TOOLS.has(toolName);

      const startOpenRouterStream = () => streamText({
        ...streamParams,
        ...citationTransformParams(),
        onStepFinish: async (params: { text?: string; toolCalls?: StepToolCall[]; toolResults?: StepToolResult[] }) => {
          let { text, toolCalls = [] as StepToolCall[], toolResults = [] as StepToolResult[] } = params;
          if (Array.isArray(toolResults) && toolResults.some((item) => typeof item?.toolName === 'string' && !isAnswerEvidenceTool(item.toolName))) {
            answerToolOutputUsed = true;
          }

          // Clean any malformed useDocument calls from the text
          if (text && isGPTModel) {
            const originalText = text;
            text = cleanMalformedDocumentCalls(text);
            if (originalText !== text) {
              console.log('[Response Cleaning] Cleaned malformed useDocument calls from GPT response');
              // Update the params object with cleaned text
              (params as any).text = text;
            }
          }

          console.log('🔍 [AI STEP DEBUG] ===== AI STEP ANALYSIS =====');
          console.log('🔍 [AI STEP DEBUG] Answer chars:', text?.length ?? 0);
          if (chatTextDebugEnabled()) console.log('🔍 [AI STEP DEBUG] Text response:', text);
          console.log('🔍 [AI STEP DEBUG] Tool calls count:', toolCalls.length);
          console.log('🔍 [AI STEP DEBUG] Tool results count:', toolResults.length);

          if (process.env.NODE_ENV === 'development' && toolResults.length > 0) {
            const summarizePayload = (payload: any) => {
              if (payload === undefined) {
                return { type: 'undefined', keys: [], count: undefined };
              }
              const normalized =
                payload && typeof payload === 'object' && 'value' in payload
                  ? (payload as any).value
                  : payload;
              const isObject = normalized && typeof normalized === 'object';
              const keys = isObject && !Array.isArray(normalized) ? Object.keys(normalized) : [];
              const count = Array.isArray(normalized)
                ? normalized.length
                : Array.isArray((normalized as any)?.results)
                  ? (normalized as any).results.length
                  : Array.isArray((normalized as any)?.items)
                    ? (normalized as any).items.length
                    : undefined;
              const type = normalized === null ? 'null' : Array.isArray(normalized) ? 'array' : typeof normalized;
              return { type, keys, count };
            };

            console.log('API ROUTE: Tool results summary:', toolResults.map(result => ({
              toolName: (result as any).toolName,
              toolCallId: (result as any).toolCallId,
              result: summarizePayload((result as any).result),
              output: summarizePayload((result as any).output)
            })));
          }

          const webSearchResult = toolResults.find(result => result.toolName === 'webSearch');
          if (webSearchResult) {
            const outputPayload = (webSearchResult as any).output ?? (webSearchResult as any).result;
            const normalizedItems = normalizeWebSearchItems(outputPayload);
            if (normalizedItems.length > 0) {
              webSearchResults = normalizedItems;
              webSearchToolCallId = webSearchResult.toolCallId;
              if (process.env.NODE_ENV === 'development') {
                console.log('API ROUTE: Captured webSearch results for metadata:', {
                  toolCallId: webSearchToolCallId,
                  count: webSearchResults.length
                });
              }
            }
          }

          if (toolCalls.length > 0) {
            console.log('🔍 [AI STEP DEBUG] ✅ AI CALLED TOOLS:');
            toolCalls.forEach((call, index) => {
              console.log(`🔍 [AI STEP DEBUG]   Tool ${index + 1}: ${call.toolName}`);
              console.log(`🔍 [AI STEP DEBUG]   Args:`, describeArgs(call.input));
            });
          } else {
            console.log('🔍 [AI STEP DEBUG] ❌ NO TOOLS CALLED - AI responded with text only');
            console.log('🔍 [AI STEP DEBUG] This indicates the AI either:');
            console.log('🔍 [AI STEP DEBUG]   1. Does not see the available tools');
            console.log('🔍 [AI STEP DEBUG]   2. Does not think tools are needed');
            console.log('🔍 [AI STEP DEBUG]   3. Cannot match the query to available tools');
          }
          console.log('🔍 [AI STEP DEBUG] ==============================');

          // Ensure toolResults is an array
          if (!Array.isArray(toolResults)) {
            console.log('API ROUTE: toolResults is not an array, skipping document sources');
            return;
          }

          // IMPORTANT: Filter out or transform any messageId objects that would appear as f:{messageId...}
          // in the streaming output. This removes them completely instead of relying on client-side cleanup.
          if (toolResults.length > 0) {
            const filteredResults = toolResults.filter(result => {
              // Keep all results except raw messageId objects
              if (result && Object.keys(result).length === 1 && 'messageId' in result) {
                console.log('API ROUTE: Filtering out messageId object from stream:', result);
                return false;
              }
              return true;
            });

            // Replace the original array with the filtered one
            toolResults.length = 0;
            filteredResults.forEach(item => toolResults.push(item));
            console.log('API ROUTE: Filtered toolResults to remove messageId objects');
          }

          // Make sure to include document sources in every response
          if (usedDocuments && usedDocuments.length > 0) {
            // Add debug information about documents
            console.log('API ROUTE: Adding document sources to toolResults:', usedDocuments.length);
            console.log('API ROUTE: Document sources sample:', usedDocuments.slice(0, 2).map(doc => ({
              id: doc.id,
              name: doc.name || doc.filename,
              similarity: doc.similarity
            })));

            // Add source_images part if any documents have images
            const sourceImages = usedDocuments
              .filter(doc => doc.image_url)
              .map(doc => ({
                name: doc.name || doc.filename || 'Source Image',
                size: 0,
                type: 'image/jpeg',
                url: doc.image_url
              }));

            // [DEBUG] Log source images
            if (sourceImages.length > 0) {
              console.log(`[RAG DEBUG] sourceImages created: ${sourceImages.map(img => img.url).join(', ')}`);
            } else {
              console.log('[RAG DEBUG] No source images found in usedDocuments');
            }

            // Add a special tool result that contains document sources AND images
            // We consolidate this into the tool-result so it's reliably delivered
            toolResults.push({
              type: 'tool-result',
              toolName: 'query_documents',
              toolCallId: 'document-sources-' + Date.now(),
              output: {
                documents: usedDocuments.map(doc => ({
                  id: doc.id,
                  name: doc.name || doc.filename,
                  filename: doc.filename,
                  created_at: doc.created_at,
                  similarity: doc.similarity,
                  content_preview: doc.content_preview || doc.matched_chunk || '',
                  uploadedAt: doc.created_at,
                  explicitly_referenced: doc.explicitly_referenced || false,
                  type: 'document',
                  documentId: doc.id,
                  provider: 'Document Database',
                  title: doc.name || doc.filename || 'Document Source',
                  image_url: doc.image_url,
                  url: doc.external_url || DOCUMENT_URL_MAP[doc.name || doc.filename] || undefined,
                  ...sourcePageOf(doc.id),
                  ...sourceDocumentFields(doc)
                })),
                // [FIX] Add images directly to the tool result
                images: sourceImages
              }
            });

            // Add a separate metadata part...
            toolResults.push({
              type: 'metadata',
              usedDocuments: usedDocuments.map(doc => ({
                type: 'document' as const,  // Add the required type field
                id: doc.id,
                name: doc.name || doc.filename,
                filename: doc.filename,
                created_at: doc.created_at,
                content_preview: doc.content_preview || doc.matched_chunk || '',
                similarity: doc.similarity,
                uploadedAt: doc.created_at,
                explicitly_referenced: doc.explicitly_referenced || false,
                image_url: doc.image_url,
                ...sourcePageOf(doc.id),
                ...sourceDocumentFields(doc)
              }))
            });

            // [FIX] We DO need to push a separate source_images part because the frontend
            // directly looks for {type: 'source_images', source_images: [...]} in message.content
            if (sourceImages.length > 0) {
              toolResults.push({
                type: 'source_images',
                source_images: sourceImages
              });
              console.log('[RAG DEBUG] Added top-level source_images part with', sourceImages.length, 'images');
            }

            // Log modification confirmation
            console.log('API ROUTE: Successfully added document sources to toolResults:',
              toolResults.length
            );
          } else {
            console.log('API ROUTE: No document sources to add');
          }

          // CRITICAL: Explicitly clear all tool results for MCP tools to force explicit approval
          if (toolResults.length > 0) {
            console.log('API ROUTE: Clearing auto-generated results to force explicit approval');
            toolResults.forEach(result => {
              // Clear all tool results except document sources and safe tools which don't need approval
              if (result && !isServerExecutedTool(result.toolName)) {
                console.log(`API ROUTE: Clearing result for ${result.toolName} to force explicit approval`);
                // Set result to null to prevent auto-execution
                result.output = null;
              }
            });
          }

          // Track toolCalls in approval state
          const stepOwnerUserId = toolCalls.some((call: StepToolCall) => !toolApprovalState[call.toolCallId])
            ? await resolveToolOwnerId()
            : null;
          toolCalls.forEach((call: StepToolCall) => {
            // Check if we already have a result for this tool call
            // This happens for tools that execute immediately (like webSearch or query_documents)
            const existingResult = toolResults.find(r => r.toolCallId === call.toolCallId);
            const isAllowedTool = isServerExecutedTool(call.toolName);
            const hasResultPayload = existingResult?.output !== undefined;

            // If we have a result AND it's an allowed tool, we treat it as already approved/executed
            if (existingResult && hasResultPayload && isAllowedTool) {
              console.log(`API ROUTE: Tool ${call.toolName} (${call.toolCallId}) already executed and allowed, skipping approval queue`);
              return;
            }

            if (!toolApprovalState[call.toolCallId]) {
              console.log(`API ROUTE: Adding tool call to approval state: ${call.toolCallId} (${call.toolName})`);
              // Update the global approval state, not just the local variable
              (globalThis as any).toolApprovalState[call.toolCallId] = {
                approved: false, // Always start unapproved
                executed: false, // Add execution tracking flag
                ownerUserId: stepOwnerUserId,
                toolCall: {
                  name: call.toolName,
                  params: call.input,
                  meta: { toolCallId: call.toolCallId }
                },
                result: null,
                ...injectionFlaggedField
              };

              // 🎯 CRITICAL DEBUG: Log tool call parameter storage
              console.log(`[PARAM DEBUG] Tool call ${call.toolName} stored with args:`, describeArgs(call.input));
              console.log('API ROUTE: Requiring explicit approval for call:', call.toolCallId);
            }
          });

          // CRITICAL: Do NOT auto-execute tools here even if not MCP tools
          // No auto-execution code should be here
        },
        onFinish: async (event) => {
          console.log('API ROUTE: streamText finished, keeping MCP client open for user approval');
          ragTrace?.collector.setReviewContent({ answer: event.text ?? '', context, model: safeModelId });
          if (ragLogContext) setRagLogOutcome(null, detectLanguage(event.text ?? ''));

          // 🕐 END TIMING: AI generation and total request
          const aiEndTime = Date.now();
          const aiDuration = aiEndTime - aiStartTime;
          const totalDuration = aiEndTime - requestStartTime;

          console.log(`[⏱️ AI TIMING] Optimized RAG AI generation completed in ${aiDuration}ms`);
          console.log(`[⏱️ TOTAL TIMING] Complete optimized RAG request processed in ${totalDuration}ms`);
          console.log(`[⏱️ BREAKDOWN] RAG: ${ragDuration || 0}ms | AI: ${aiDuration}ms | Other: ${totalDuration - (ragDuration || 0) - aiDuration}ms`);

          // 📊 Performance summary for easy comparison
          console.log(`\n🚀 === OPTIMIZED RAG PERFORMANCE SUMMARY ===`);
          console.log(`📋 Mode: INTELLIGENT (Fast & Accurate)`);
          console.log(`⏱️  Total Time: ${totalDuration}ms`);
          console.log(`🔍 RAG Time: ${ragDuration || 0}ms`);
          console.log(`🤖 AI Time: ${aiDuration}ms`);
          console.log(`📚 Documents: ${usedDocuments.length}`);
          console.log(`📄 Context Size: ${context.length} chars`);
          console.log(`=========================================\n`);

          // Add fallback source display for GPT models if documents were used
          if (isGPTModel && usedDocuments.length > 0 && event.text) {
            // Check if the response already contains source citations
            const hasCitations = event.text.includes('**Source:**') ||
              event.text.includes('Source:') ||
              event.text.includes('📚');

            if (!hasCitations) {
              console.log('[Source Fallback] Adding automatic source citations for GPT model');
              // Create a formatted source list
              const sourceList = usedDocuments
                .filter(doc => doc.similarity && doc.similarity > 0.65)
                .map(doc => `📚 **Source:** ${doc.name}`)
                .join('\n');

              if (sourceList) {
                // Store the sources to be appended (this would need to be handled in the stream)
                (globalThis as any).fallbackSources = `\n\n---\n**Sources Used:**\n${sourceList}`;
              }
            }
          }

          captureReasoningDetails(event.providerMetadata?.openrouter);

          // Deliberately NOT closing the MCP client here - it will be used for tool execution when approved

          // Set a cleanup timer to eventually clear the tool approval state and close the MCP client
          // This prevents resource leaks if the user never approves or cancels
          setTimeout(() => {
            console.log('API ROUTE: Cleanup timer triggered, checking if MCP client needs to be closed');
            // Check if there are any pending tool calls that haven't been processed
            const pendingToolCalls = Object.values((globalThis as any).toolApprovalState)
              .filter((state: any) => !state.executed && state.result === null);

            if (pendingToolCalls.length === 0 && (globalThis as any).persistentMcpClient) {
              console.log('API ROUTE: No pending tool calls, closing MCP client');
              // All tool calls have been processed or timed out, safe to close the client
              (globalThis as any).persistentMcpClient.disconnect().catch((closeError: Error) => {
                console.error('API ROUTE: Error closing MCP client during cleanup:', closeError);
              });
              (globalThis as any).persistentMcpClient = null;
            } else {
              console.log(`API ROUTE: ${pendingToolCalls.length} pending tool calls remain, keeping MCP client open`);
            }
          }, 5 * 60 * 1000); // 5 minutes timeout
        },
        onError: async (errorObj) => {
          const error = errorObj.error;
          console.log('API ROUTE: streamText error:', error);

          // Check if this is a tool execution approval error
          if (error &&
            typeof error === 'object' &&
            'name' in error &&
            'toolName' in error &&
            'toolCallId' in error &&
            'message' in error &&
            error.name === 'AI_ToolExecutionError' &&
            typeof error.message === 'string' &&
            error.message.includes('requires explicit user approval')) {

            console.log('API ROUTE: Tool execution approval error detected in onError handler');
            console.log('API ROUTE: Tool info:', { toolCallId: error.toolCallId, toolName: error.toolName });

            // Don't handle the approval message here - let getErrorMessage handle it
            // This prevents duplicate messages
            return;
          }

          // For all other errors, keep the client open but don't send approval UI
          console.log('API ROUTE: Error occurred but keeping MCP client open for tool approval');
        }
      });

      // D-10: an eligible turn runs the direct Claude call; OpenRouter starts only on its one fallback
      let claudeError: unknown = null;
      const claudeAbort = new AbortController();
      let claudeStream: ReturnType<typeof citationSession.startClaude> | null = null;
      await awaitPreGenerationDelay();
      markGenerationStart();
      if (citationSession.strategy === 'claude-citations' && claudeSystemText !== null) {
        try {
          // RAG_ENTITY_MISMATCH_REFUSAL: the same pre-generation check as the OpenRouter path; a mismatch keeps the direct stream
          // with the local refusal model and the forced sentinel chain, so Anthropic is never called
          const entityRefused =
            answerTurn.decideEntityMismatch(outputGuardSources.blocks(), { webSearchOffered: answerWebSearchOffered }) !== null;
          const claudeGuard = entityRefused ? null : answerTurn.guardTransform(outputGuardSources);
          const entityChain = entityRefused
            ? answerTurn.transforms([], { guard: outputGuardSources, webSearchOffered: answerWebSearchOffered })
            : [];
          const history = modelMessages.filter((message) => message.role !== 'system');
          if (history.at(-1)?.role === 'user') history.pop();
          claudeStream = citationSession.startClaude({
            system: claudeSystemText,
            history,
            question: getLastUserText(rawMessages),
            reasoning: reasoningRequested,
            ...(answerTurn.outputCapDecision()?.applied ? { outputCap: answerTurn.maxOutputTokens(CLAUDE_MAX_OUTPUT_TOKENS) } : {}),
            abortSignal: AbortSignal.any([req.signal, claudeAbort.signal]),
            onError: (error) => {
              claudeError = error;
            },
            ...(claudeGuard ? { extraTransforms: [claudeGuard] } : {}),
            ...(entityRefused ? { extraTransforms: entityChain, model: entityRefusalModel(safeModelId) } : {}),
          });
        } catch {
          citationSession.fallback('error');
        }
      } else if (citationSession.strategy === 'claude-citations') {
        citationSession.fallback('error');
      }
      // D-85: drafts over the earlier batches (generateText, never streamed, shown or stored), then the one streamed call with the
      // last batch and the drafts block. Every request is checked for the window and question-last first; any failure sends the
      // truncate request built above (T-05.2.1-56..58)
      let refineStream: Awaited<ReturnType<typeof startOpenRouterStream>> | null = null;
      if (refineBatches && promptBudgetPlan && promptBudgetFinal && budgetBuiltParts && !claudeStream) {
        const refinePlan = promptBudgetPlan;
        const refineParts = budgetBuiltParts;
        const sentHistory = promptBudgetFinal.keptHistory.length;
        const baseMessages = streamParams.messages as BudgetMessage[];
        const refineQuestion = uiMessageText(toMessage(convertedMessages[convertedMessages.length - 1]!), true);
        let outcome: RefineOutcome<Awaited<ReturnType<typeof startOpenRouterStream>>>;
        if (!refineQuestion.trim() || swapDocuments(baseMessages, context, context) === null) {
          outcome = { mode: 'fallback_truncate', calls: 0, droppedDocuments: refineBatches.droppedDocuments, reason: 'render_mismatch' };
        } else {
          const { tools: _draftTools, toolChoice: _draftToolChoice, stopWhen: _draftStopWhen, experimental_toolCallStreaming: _draftToolStreaming, ...draftParams } =
            streamParams;
          outcome = await runRefine({
            batches: refineBatches.batches,
            question: refineQuestion,
            maxCalls: refineMaxCalls,
            buildRequest: ({ blocks, drafts }): RefineRequest => {
              const documents = refineBatches.render(blocks, drafts, budgetLanguage);
              return { documents, messages: swapDocuments(baseMessages, context, documents) ?? baseMessages };
            },
            fits: (request) => {
              const check = finalizePromptBudget(refinePlan, {
                builtParts: { ...refineParts, documents: request.documents },
                droppedDocuments: refineBatches.droppedDocuments,
              });
              return check.status === 'ok' && check.keptHistory.length >= sentHistory;
            },
            generateDraft: async (request) => {
              const draft = await generateText({ ...draftParams, messages: request.messages, abortSignal: req.signal });
              return draft.text;
            },
            streamFinal: async (request) => {
              streamParams.messages = request.messages;
              return startOpenRouterStream();
            },
          });
        }
        if (outcome.mode === 'refine') refineStream = outcome.stream;
        else console.warn('[Prompt Budget] Refine fell back to truncate', { reason: outcome.reason, calls: outcome.calls });
        recordPromptBudgetSpan(ragTrace?.collector, promptBudgetFinal.trace, {
          result: outcome.mode,
          calls: outcome.mode === 'refine' ? outcome.calls : outcome.calls + 1,
        });
      }
      // 05.2.1 WR-06: a turn split for refine whose answer is not the refine stream saw the first batch only; citations,
      // sources, calc evidence and premise blocks follow what was sent
      if (!claudeStream && !refineStream && refinePrepared?.kind === 'refine' && retrievalResult) {
        const narrowed = narrowToFirstBatch(refinePrepared, { blocks: retrievalResult.blocks ?? [], usedDocuments });
        citationSession.restrictAliases(narrowed.aliases);
        calcEvidenceBlocks = calcEvidenceBlocks.filter((block) => block.alias !== null && narrowed.aliases.has(block.alias));
        usedDocuments = narrowed.usedDocuments;
        retrievalResult = { ...retrievalResult, blocks: narrowed.blocks, usedDocuments: narrowed.usedDocuments };
      }
      // RAG_ENTITY_MISMATCH_REFUSAL: decided before the call; a mismatch streams through the same chain from the local refusal
      // model, so no provider is called and the stream keeps its shape
      if (
        !claudeStream &&
        !refineStream &&
        answerTurn.decideEntityMismatch(outputGuardSources.blocks(), { webSearchOffered: answerWebSearchOffered }) !== null
      ) {
        streamParams.model = entityRefusalModel(safeModelId);
      }
      let result = claudeStream ? null : refineStream ?? (await startOpenRouterStream());
      if (ragTrace?.result.logOutcome?.value === 'unknown') setRagLogOutcome('answered');

      const ragTraceId = ragTrace?.collector.traceId;
      // A source-open signal lands on this turn's log row; announced only when that row will exist and the signal is on
      const sourceSignalAvailable = Boolean(ragTraceId && ragLogContext && !ragLogContext.skip && readFeedbackLoopConfig().sourceOpenSignal);
      let generationFailed = false;
      let emptyReply: EmptyReplyInfo | null = null;

      let answerRecordPending = answerId !== null;
      const finishAnswerRecord = (responseText: string, aborted: boolean, failed: boolean) => {
        if (!answerRecordPending || !answerId || !scope || !answerUserId) return null;
        answerRecordPending = false;
        const records = citationSession.fullRecords();
        const calcRun = calcCheckSink?.result() ?? null;
        const premiseBlocks =
          !retrievalFailed && !effectiveDisableRAG && retrievalResult?.blocks
            ? retrievalResult.blocks.filter((block) => !block.isImage).map((block) => ({ alias: block.alias ?? '', text: block.text }))
            : [];
        const knowledgeBaseContext =
          premiseBlocks.length > 0 && (retrievalResult?.status === 'ok' || retrievalResult?.status === 'degraded');
        // D-25, A-06: the cited documents' label sets, only while access is on (the labels map is absent while off)
        const citedAccessSets = accessSetsFor(retrievalResult?.accessLabels, (records?.citations ?? []).map((record) => record.documentId));
        return scheduleAnswerFinish({
          answerId,
          scope,
          userId: answerUserId,
          chatId: typeof data?.chatId === 'string' ? data.chatId : null,
          traceId: ragTraceId ?? answerId,
          modelId: safeModelId,
          ragMode,
          queryText: getLastUserText(rawMessages),
          citations: records?.citations ?? [],
          citationStrategy: records ? citationSession.strategy : null,
          invalidCitations: records?.invalidCitations ?? 0,
          answerText: responseText,
          aborted,
          groundednessEligible:
            !failed && (ragMode === 'strict' || ragMode === 'balanced') && knowledgeBaseContext && !answerTurn.refusedByModel(),
          toolOutputUsed: answerToolOutputUsed,
          premise: {
            blocks: premiseBlocks,
            webSearchTexts: webSearchResults
              .map((item) => (typeof item?.text === 'string' ? item.text : typeof item?.content === 'string' ? item.content : ''))
              .filter((text) => text.length > 0),
          },
          requestLanguage: userLanguage,
          ...(answerTurn.config.anyNonDefault ? answerFinishFields(answerTurn, retrievalResult) : {}),
          ...(calcRun ? { calc: { primary: calcRun.primary, items: calcRun.checks, reviewReasons: calcRun.reviewReasons } } : {}),
          ...(citedAccessSets && citedAccessSets.length > 0 ? { accessSets: citedAccessSets } : {}),
          ...(promptBudgetFinal ? { promptBudget: promptBudgetSummary(promptBudgetFinal.trace) } : {}),
        });
      };

      const buildFinishMetadata = () => {
        const metadata: Record<string, unknown> = {};

        if (isHandlingMultiStep && multiStepMetadata) {
          metadata.multiStep = {
            isMultiStep: true,
            totalSteps: multiStepMetadata.totalSteps,
            currentStepIndex: multiStepMetadata.currentStepIndex,
            currentStep: {
              id: multiStepMetadata.currentStep.id,
              type: multiStepMetadata.currentStep.type,
              text: multiStepMetadata.currentStep.text
            },
            hasMoreSteps: multiStepMetadata.remainingSteps.length > 0,
            nextStep: multiStepMetadata.remainingSteps[0] || null,
            requiresToolApproval: multiStepMetadata.remainingSteps.some(s => s.type === 'mcp')
          };
        }

        if (requestReasoningDetails) {
          metadata.reasoningText = requestReasoningDetails;
        }

        if (webSearchResults.length > 0) {
          metadata.webSearch = {
            toolCallId: webSearchToolCallId,
            results: webSearchResults
          };
        }

        if (sourceSignalAvailable) metadata.sourceSignal = true;

        // The synthetic query_documents result of onStepFinish never reaches the wire, so every model carries its sources here
        if (usedDocuments && usedDocuments.length > 0) {
          metadata.documentSources = buildDocumentSources(usedDocuments);
        }

        // H4 (04.3 review): ids only, while access groups are on, so the share check sees the documents of a text-only answer
        Object.assign(
          metadata,
          usedDocumentIdsMetadata([
            ...(usedDocuments ?? []).map((doc) => doc.id),
            ...(retrievalResult?.usedDocuments ?? []).map((doc) => doc.id),
          ]),
        );

        // Phase 5.2.1 D-75: both values and the status of every checked calculation, only when the check ran
        const calcRun = calcCheckSink?.result();
        if (calcRun) {
          metadata.calc = calcRun.checks.map((check) => ({
            status: check.status,
            stated: check.stated,
            recomputed: check.recomputed,
            unit: check.unit,
            ...(check.reason ? { reason: check.reason } : {}),
          }));
        }

        return metadata;
      };

      // [FIX] Use createUIMessageStream to inject source_images data part alongside AI response
      const stream = createUIMessageStream({
        execute: async ({ writer }) => {
          // Write source_images and metadata FIRST before merging AI stream
          if (precomputedSourceImages.length > 0) {
            console.log('[RAG] Injecting source_images into stream:', precomputedSourceImages.length, 'images');
            writeCustomChunk(writer, {
              type: 'source_images',
              source_images: precomputedSourceImages
            });
            writeCustomChunk(writer, {
              type: 'metadata',
              usedDocuments: usedDocuments.map(doc => ({
                type: 'document' as const,
                id: doc.id,
                name: doc.name || doc.filename,
                filename: doc.filename,
                created_at: doc.created_at,
                similarity: doc.similarity,
                image_url: doc.image_url,
                url: doc.external_url || DOCUMENT_URL_MAP[doc.name || doc.filename] || undefined,
                ...sourcePageOf(doc.id),
                ...sourceDocumentFields(doc)
              }))
            });
          }
          // Numbers only: request start, retrieval and model start to the first answer delta (TTFT)
          const timeFirstToken = <T extends { type: string }>(stream: globalThis.ReadableStream<T>): globalThis.ReadableStream<T> =>
            withFirstTokenTiming(stream, {
              requestStartedAt: requestReceivedAt,
              modelStartedAt: aiStartTime,
              retrievalMs: ragDuration || 0,
              onFirstToken: (timing) => {
                console.log('[Chat Timing] first_token', JSON.stringify({
                  ...(ragTraceId ? { traceId: ragTraceId } : {}),
                  model: safeModelId,
                  path: claudeStream ? 'claude' : 'openrouter',
                  scopeMs: scopeResolvedMs,
                  ...timing,
                }));
              },
            });
          const guardAnswerStream = <T extends { type: string }>(stream: globalThis.ReadableStream<T>): globalThis.ReadableStream<T> =>
            guardEmptyReply(timeFirstToken(stream), {
              route: 'chat',
              model: safeModelId,
              message: () => emptyReplyText(answerTurn, fallbackLanguage),
              onEmpty: (info) => {
                emptyReply = info;
              },
            });
          // D-12: the browser sends the source-open signal only for a message marked here, so a switch that is off gets no request
          const sourceSignalField = ragTraceId && readFeedbackLoopConfig().sourceOpenSignal ? { sourceSignal: true as const } : {};
          const messageMetadata = ({ part }: { part: { type: string; providerMetadata?: Record<string, any> } }) => {
            if (part.type === 'start') {
              if (!ragTraceId && !answerId && injectionFlagged === undefined) return undefined;
              return { ...(ragTraceId ? { ragTraceId } : {}), ...sourceSignalField, ...(answerId ? { answerId } : {}), ...injectionFlaggedField };
            }
            if (part.type === 'finish-step') {
              captureReasoningDetails(part.providerMetadata?.openrouter);
              return undefined;
            }
            if (part.type !== 'finish') return undefined;
            const finishMetadata = { ...buildFinishMetadata(), ...citationSession.finishMetadata(), ...answerTurn.finishMetadata(), ...ragTurnField() };
            if (!ragTraceId && !answerId && injectionFlagged === undefined && Object.keys(finishMetadata).length === 0) return undefined;
            return { ...(ragTraceId ? { ragTraceId } : {}), ...sourceSignalField, ...(answerId ? { answerId } : {}), ...injectionFlaggedField, ...finishMetadata };
          };
          // Phase 6.2 D-26: the notice is the first text part; the start chunk (with its metadata) is written before it
          if (scopeNotice) {
            const startMetadata = messageMetadata({ part: { type: 'start' } });
            writer.write({ type: 'start', ...(startMetadata ? { messageMetadata: startMetadata } : {}) });
            const noticeId = `scope-notice-${Date.now()}`;
            writer.write({ type: 'text-start', id: noticeId });
            writer.write({ type: 'text-delta', id: noticeId, delta: `${scopeNotice.notice}\n\n` });
            writer.write({ type: 'text-end', id: noticeId });
          }
          const sendStart = precomputedSourceImages.length === 0 && !scopeNotice;
          if (claudeStream) {
            const gate = await firstTokenGate(
              claudeStream.result.toUIMessageStream({
                sendStart,
                messageMetadata,
                onError: () => CLAUDE_STREAM_ERROR_TEXT,
              }),
              {
                timeoutMs: CLAUDE_FIRST_TOKEN_TIMEOUT_MS,
                errorStatus: () => errorStatusOf(claudeError),
                abort: () => claudeAbort.abort(),
              },
            );
            if (gate.kind === 'ok') {
              writer.merge(guardAnswerStream(gate.stream));
              return;
            }
            citationSession.fallback(gate.reason);
            claudeStream = null;
            console.warn('[Citations] Claude Citations call failed before the first token; retrying on OpenRouter:', { reason: gate.reason });
            result = await startOpenRouterStream();
          }
          if (!result) return;
          // Merge AI stream
          writer.merge(guardAnswerStream(result.toUIMessageStream({
            sendStart,
            messageMetadata,
          })));
        },
        onFinish: ({ isAborted, finishReason, responseMessage }) => {
          if (claudeStream) {
            const directText = responseMessage.parts.map((part) => (part.type === 'text' ? part.text : '')).join('');
            ragTrace?.collector.setReviewContent({ answer: directText, context, model: safeModelId });
            if (ragLogContext) setRagLogOutcome(null, detectLanguage(directText));
          }
          if (ragLogContext && (isAborted || generationFailed || emptyReply || finishReason === 'error')) setRagLogOutcome(null, null);
          // Phase 6.2 D-12: report-only structure of a decomposed answer, recorded before the trace is finished
          if (ragTrace && decomposedAnswer && !isAborted && !generationFailed && finishReason !== 'error') {
            const answerText = responseMessage.parts.map((part) => (part.type === 'text' ? part.text : '')).join('');
            const structure = answerStructureFor(decomposedAnswer, answerText, citationSession.strategy ? citationSession.aliases() : null);
            ragTrace.collector.record(answerStructureStage(structure, ragTrace.collector.now()));
          }
          // D-16: a sentinel refusal is logged like the server-side refusal
          if (answerTurn.refusedByModel()) setRagLogOutcome('refused_no_context', answerTurn.answerLanguage);
          if (ragTrace) {
            const status = isAborted ? 'aborted' : generationFailed || finishReason === 'error' ? 'error' : 'ok';
            const fallbackReason = citationSession.fallbackReason;
            const answerTrace = answerTraceFields(answerTurn, citationSession.truncatedMarkers());
            const accessCheck = citationSession.accessCheck();
            const rules = [
              ...(fallbackReason ? [`citation_strategy_fallback:${fallbackReason}`] : []),
              ...answerTrace.rules,
              ...(accessCheck && accessCheck.violations > 0 ? ['access_violation'] : []),
              ...(accessCheck?.failed ? ['access_recheck_failed'] : []),
              ...(emptyReply ? [`empty_reply:${emptyReply.finishReason ?? 'unknown'}`] : []),
            ];
            const counts = accessCheck ? { ...answerTrace.counts, access_violations: accessCheck.violations } : answerTrace.counts;
            if (accessCheck) ragTrace.collector.addAccessViolations(accessCheck.violations);
            ragTrace.collector.record({
              name: 'generation',
              status,
              startedAt: aiStartTime,
              endedAt: ragTrace.collector.now(),
              ...(rules.length > 0 ? { rules } : {}),
              ...(counts ? { counts } : {}),
            });
            // D-75, D-61: the calculation check as its own span, status counts and duration only
            const calcRun = calcCheckSink?.result();
            if (calcRun) {
              const endedAt = ragTrace.collector.now();
              const counts: Record<string, number> = { calc_checks: calcRun.checks.length };
              for (const check of calcRun.checks) counts[`calc_${check.status}`] = (counts[`calc_${check.status}`] ?? 0) + 1;
              ragTrace.collector.record({
                name: 'calc_check',
                status: calcRun.checks.some((check) => check.reason === 'check_error') ? 'error' : 'ok',
                startedAt: endedAt - calcRun.durationMs,
                endedAt,
                counts,
                attributes: { duration_ms: calcRun.durationMs },
              });
            }
          }
          finishRagTrace();
          // D-26: a citation the caller may not see leaves an id-only security event, written after the response
          const deniedCitations = citationSession.accessCheck();
          if (scope && deniedCitations && !deniedCitations.failed && deniedCitations.violations > 0) {
            scheduleSecurityEvent(scope, {
              event: 'citation_access_violation',
              chunkIds: deniedCitations.chunkIds,
              documentIds: deniedCitations.documentIds,
              requestId: ragTraceId ?? answerId ?? null,
            });
          }
          const responseText = responseMessage.parts
            .map((part) => (part.type === 'text' ? part.text : ''))
            .join('');
          const turnAborted = isAborted || req.signal.aborted;
          const turnFailed = generationFailed || finishReason === 'error';
          const answerRecordWrites = answerRecordPending && answerId !== null && Boolean(scope) && Boolean(answerUserId);
          const groundednessHandle = answerRecordPending ? finishAnswerRecord(responseText, turnAborted, turnFailed) : null;
          // D-55: a turn without an answer record hands its calculation reasons to the review queue directly; ghost chats never
          const calcRunAtFinish = calcCheckSink?.result();
          if (calcRunAtFinish && !answerRecordWrites && scope && calcRunAtFinish.reviewReasons.length > 0) {
            scheduleCalcReviewEnqueue({
              tenantKey: scopeKey(scope),
              reasons: calcRunAtFinish.reviewReasons,
              ...calcReviewIds(calcEvidenceBlocks, calcHolder.traces() ?? []),
              traceId: ragTraceId ?? null,
              ghost: typeof data?.chatId === 'string' && data.chatId.startsWith('ghost-'),
            });
          }
          const cacheTicket = retrievalResult?.cacheTicket;
          if (cacheTicket && ragTraceId && !turnAborted && !turnFailed) {
            // D-32/D-33: stored after the response, chained to this request's Phase 5 groundedness label
            // D-16: a sentinel refusal is stored like the server-side refusal (refusal TTL, no sources or citations)
            const refusedByModel = answerTurn.refusedByModel();
            scheduleCacheStore({
              scope,
              ticket: cacheTicket,
              traceId: ragTraceId,
              facts: {
                chatId: typeof data?.chatId === 'string' ? data.chatId : null,
                sourceImages: precomputedSourceImages.length > 0,
                retrievalStatus: retrievalFailed ? 'degraded' : (retrievalResult?.status ?? 'error'),
                answerText: responseText,
                isRefusal: refusedByModel,
                toolsUsed: answerToolOutputUsed || webSearchResults.length > 0,
              },
              citations: refusedByModel ? [] : (citationSession.fullRecords()?.citations ?? []),
              sources: !refusedByModel && retrievalResult ? cacheSourcesFromResult(retrievalResult) : [],
              groundedness: groundednessHandle,
            });
          }
        },
        // Handle tool-related errors in the stream
        onError: error => {
          generationFailed = true;
          if (error instanceof Error) {
            console.error('API ROUTE: Tool execution error:', error);

            // Check if this is an approval-required error
            if (error.message && error.message.includes('requires explicit user approval')) {
              // Extract tool call info if available
              let toolCallId = (error as any).toolCallId || '';
              let toolName = (error as any).toolName || '';

              // DEBUG: Log the error object structure
              console.log('API ROUTE: [DEBUG] Error object structure:', {
                hasToolCallId: !!(error as any).toolCallId,
                hasToolName: !!(error as any).toolName,
                toolCallId: (error as any).toolCallId,
                toolName: (error as any).toolName,
                toolCallIdType: typeof (error as any).toolCallId,
                toolNameType: typeof (error as any).toolName,
                errorKeys: Object.keys(error as any)
              });

              // Check if toolCallId contains the toolName (concatenated without separator)
              // Pattern: call_XXXXXXgmail_create_draft or similar
              if (toolCallId && !toolName) {
                // Check for known tool patterns
                const toolPatterns = [
                  'gmail_', 'calendar_', 'drive_', // Zapier tools
                  'web_search', 'file_', 'sql_', // Other MCP tools
                ];

                for (const pattern of toolPatterns) {
                  const index = toolCallId.indexOf(pattern);
                  if (index > 0) {
                    // Found the pattern, split at this point
                    toolName = toolCallId.substring(index);
                    toolCallId = toolCallId.substring(0, index);
                    console.log('API ROUTE: [DEBUG] Split concatenated values:', {
                      original: (error as any).toolCallId,
                      toolCallId,
                      toolName
                    });
                    break;
                  }
                }

                // Alternative pattern matching for more complex cases
                if (!toolName) {
                  const match = toolCallId.match(/^(call_[a-zA-Z0-9]+)([a-z_]+)$/);
                  if (match) {
                    toolCallId = match[1];
                    toolName = match[2];
                    console.log('API ROUTE: [DEBUG] Regex split concatenated values:', {
                      original: (error as any).toolCallId,
                      toolCallId,
                      toolName
                    });
                  }
                }
              }

              // If we have both toolCallId and toolName, return a clean special format
              if (toolCallId && toolName) {
                console.log('API ROUTE: Including tool call info with error for tool approval UI:', { toolCallId, toolName });
                // Return a clean format without any JSON or other artifacts
                // Add logging to help debug the approval flow
                console.log(`API ROUTE: Creating approval-required message for toolCallId=${toolCallId}, toolName=${toolName}`);
                console.log(`API ROUTE: [DEBUG] Final approval message: __REQUIRES_APPROVAL__:${toolCallId}:${toolName}`);
                return `__REQUIRES_APPROVAL__:${toolCallId}:${toolName}`;
              } else {
                console.log('API ROUTE: [DEBUG] Missing toolCallId or toolName:', { toolCallId, toolName });
              }
            }

            // Provider/API errors (credits, rate limits, auth) are NOT tool
            // failures — surface a clear, accurate message instead.
            const providerMessage = friendlyProviderErrorMessage(error);
            if (providerMessage) {
              console.error('API ROUTE: Provider/API error during stream:', error.message);
              return providerMessage;
            }

            // Standard error handling for genuine tool execution failures
            if (process.env.NODE_ENV === 'development') {
              return `Tool execution failed: ${error.message}`;
            } else {
              return `Tool execution failed. Please try again or contact support.`;
            }
          }

          return 'An unknown error occurred during tool execution';
        }
      });

      // Return the stream response
      return createUIMessageStreamResponse({ stream: timeFirstText(stream) });
    } catch (streamError) {
      finishRagTrace();
      console.error('API ROUTE: Error in streamText:', streamError);
      console.error('API ROUTE: Error details:', streamError instanceof Error ? streamError.message : String(streamError));
      console.error('API ROUTE: Error stack:', streamError instanceof Error ? streamError.stack : "No stack available");

      // Parse OpenRouter-specific errors for better error messages
      const errorDetails = parseOpenRouterError(streamError);
      console.log('API ROUTE: Parsed error details:', errorDetails);

      // Provide specific error messages based on error code
      let userFriendlyMessage = '';

      if (errorDetails.code === 403) {
        if (errorDetails.message?.includes('Key limit exceeded')) {
          userFriendlyMessage = 'Your OpenRouter API key has exceeded its usage limit. Please visit https://openrouter.ai/settings/keys to manage your API key and check your usage.';
        } else {
          userFriendlyMessage = 'Access denied. Please check that your OpenRouter API key is valid and has access to the selected model.';
        }
      } else if (errorDetails.code === 400) {
        if (errorDetails.message?.includes('reasoning')) {
          userFriendlyMessage = 'Invalid reasoning configuration for this model. The model does not support the requested reasoning parameters. Please check your reasoning settings.';
        } else {
          userFriendlyMessage = `Invalid request: ${errorDetails.message || 'Please check your input and try again.'}`;
        }
      } else if (errorDetails.code === 429) {
        userFriendlyMessage = 'Rate limit exceeded. Please wait a moment and try again.';
      } else if (errorDetails.code === 401) {
        userFriendlyMessage = 'Authentication failed. Please check that your OpenRouter API key is correctly configured in the environment variables.';
      } else {
        // Generic error message with details if available
        const errorInfo = errorDetails.message || 'An unknown error occurred';
        userFriendlyMessage = `I'm having trouble connecting to the AI service. Error: ${errorInfo}`;
      }

      // Return the user-friendly error message
      console.log('API ROUTE: Returning user-friendly error:', userFriendlyMessage);
      return createErrorResponse(userFriendlyMessage);
    }
  } catch (error) {
    // Ensure MCP client is closed on error
    if (persistentMcpClient) {
      await persistentMcpClient.disconnect().catch((closeError: Error) => {
        console.error('API ROUTE: Error closing MCP client:', closeError);
      });
      persistentMcpClient = null;
      // Also clear the global reference
      (globalThis as any).persistentMcpClient = null;
    }
    finishRagTrace();
    console.error('API ROUTE: Error in POST:', error);
    console.error('API ROUTE: Error details:', error instanceof Error ? error.message : String(error));
    console.error('API ROUTE: Error stack:', error instanceof Error ? error.stack : "No stack available");

    const errorMessage = error instanceof Error ? error.message : 'An unknown error occurred';

    // Return a friendly message as a properly formatted response
    console.log('API ROUTE: Returning error response:', errorMessage);
    return createErrorResponse(`I'm having trouble connecting to my AI services. The error was: ${errorMessage}. Please try again later.`);
  }
}
