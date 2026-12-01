/**
 * Phase 5.2.1 D-85 (RNK-08, RESEARCH "RAG_CONTEXT_OVERFLOW=refine"): answering over several calls when the ranked evidence does
 * not fit one prompt, on the chat route only. Retrieval packs up to refine_max_calls document budgets and labels every block once,
 * so each alias stays valid in every draft and in the final answer (Phase 5 D-02). The blocks are split in rank order into
 * batches of one document budget; each batch but the last gets one non-streamed draft call, and the last call is streamed with
 * the last batch plus one block titled labels.earlier_draft that holds the drafts, inside the same reference wrapping as the
 * documents (T-05.2.1-56). Every request is checked for the window and the question-last order before it is sent (D-82, D-84);
 * at most four calls (T-05.2.1-57); a failed draft falls back to truncate for the turn. Pure: no I/O, no logging of text.
 */
import { truncateToTokens } from '../ingest/text/tokens';
import { neutralizeCalcTags } from '../calc/block-tag';
import { NO_ANSWER_SENTINEL, neutralizeSentinel } from '../generation/sentinel';
import { fixedText } from '../lang/texts';
import type { ContextBlock } from '../types';
import { countContextTokens } from './budget';
import { assertQuestionLast, type BudgetMessage } from './prompt-budget';
import { promptBudgetConfig } from './prompt-budget-config';
import { docsFromBlocks, REFERENCE_NOTICE, REFERENCE_REMINDER, wrapDocuments, type WrapDoc } from './wrap';

/** One request of the refine sequence: the model messages and the rendered document part they carry. */
export interface RefineRequest {
  messages: BudgetMessage[];
  documents: string;
}

export interface BatchSplit<B> {
  /** Batches in rank order, each in rank order. */
  batches: B[][];
  /** Blocks left out: beyond the call limit, or (below the first rank) larger than one batch on their own. */
  droppedDocuments: number;
}

export interface SplitOptions<B> {
  /** The block's cost in the batch budget's unit; the raw counter over the block text by default. */
  estimate?: (block: B) => number;
}

function callLimit(maxCalls: number | undefined): number {
  const configured = maxCalls ?? promptBudgetConfig().refine_max_calls;
  return Math.max(1, Math.floor(Number.isFinite(configured) ? configured : 1));
}

/**
 * Splits ranked blocks into batches of at most `batchBudget` in rank order, at most `maxCalls` batches. A first-ranked block that
 * alone exceeds the budget is truncated to it (D-83 keeps the first-ranked block truncated); a lower-ranked one is dropped.
 */
export function splitIntoBatches<B extends { text: string }>(
  blocks: readonly B[],
  batchBudget: number,
  maxCalls: number,
  options: SplitOptions<B> = {},
): BatchSplit<B> {
  const estimate = options.estimate ?? ((block: B) => countContextTokens(block.text));
  const budget = Math.max(1, Math.floor(batchBudget));
  const limit = callLimit(maxCalls);
  const batches: B[][] = [];
  let current: B[] = [];
  let used = 0;
  let dropped = 0;
  blocks.forEach((block, index) => {
    let entry = block;
    let tokens = estimate(block);
    if (tokens > budget) {
      if (index !== 0) {
        dropped += 1;
        return;
      }
      const framing = Math.max(0, tokens - countContextTokens(block.text));
      entry = { ...block, text: truncateToTokens(block.text, Math.max(1, budget - framing)) };
      tokens = budget;
    }
    if (current.length > 0 && used + tokens > budget) {
      batches.push(current);
      current = [];
      used = 0;
    }
    current.push(entry);
    used += tokens;
  });
  if (current.length > 0) batches.push(current);
  const kept = batches.slice(0, limit);
  for (const batch of batches.slice(limit)) dropped += batch.length;
  return { batches: kept, droppedDocuments: dropped };
}

/** How the assembled context was rendered: tagged (wrapDocuments) or the legacy frame, and its links section. */
export interface RefineContextShape {
  tagged: boolean;
  links: string;
  /** Chunks the retrieval injection check flagged; their blocks keep the flagged mark in every batch. */
  flaggedChunkIds?: ReadonlySet<string>;
}

const UNTAGGED_HEAD = '\n\n=== RELEVANT INFORMATION FROM DOCUMENTS ===';
const UNTAGGED_END = '=== END OF RELEVANT INFORMATION ===\n';
const TAGGED_LINKS = /\n<doc id="links" kind="links">\n([\s\S]*)\n<\/doc>\n<\/documents>\n[^\n]*$/;

/** Reads the rendering shape of an assembled context. */
export function refineContextShape(context: string, flaggedChunkIds?: Iterable<string>): RefineContextShape {
  const flagged = flaggedChunkIds ? new Set(flaggedChunkIds) : null;
  const extra = flagged && flagged.size > 0 ? { flaggedChunkIds: flagged } : {};
  if (context.startsWith(REFERENCE_NOTICE)) {
    return { tagged: true, links: TAGGED_LINKS.exec(context)?.[1] ?? '', ...extra };
  }
  const end = context.lastIndexOf(UNTAGGED_END);
  const tail = end >= 0 ? context.slice(end + UNTAGGED_END.length) : '';
  return { tagged: false, links: tail.startsWith('\n\n') ? tail.slice(2) : '', ...extra };
}

/** The Phase 5 label line of an aliased block, as the citation labeler writes it. */
function headerOf(block: ContextBlock): string | undefined {
  return block.alias && !block.isImage ? `[${block.alias}] ${block.title}` : undefined;
}

function cleanDraft(text: string): string {
  if (text.trim() === NO_ANSWER_SENTINEL) return '';
  return neutralizeCalcTags(neutralizeSentinel(text).text).text.trim();
}

export interface RefineDrafts {
  /** labels.earlier_draft in the answer language. */
  label: string;
  texts: readonly string[];
}

/**
 * Renders blocks (in the order given) the way the assembly renders them, plus the drafts as one block titled `drafts.label` inside
 * the same frame or documents element: never as instructions (T-05.2.1-56). The links section goes into every request.
 */
export function renderRefineContext(blocks: readonly ContextBlock[], shape: RefineContextShape, drafts: RefineDrafts | null): string {
  const draftText = drafts ? drafts.texts.map(cleanDraft).filter((text) => text.length > 0).join('\n\n') : '';
  if (shape.tagged) {
    const labels = new Map<number, string>();
    blocks.forEach((block, index) => {
      const header = headerOf(block);
      if (header !== undefined) labels.set(index, header);
    });
    const docs: WrapDoc[] = docsFromBlocks(blocks, { labels, ...(shape.flaggedChunkIds ? { flaggedChunkIds: shape.flaggedChunkIds } : {}) });
    if (drafts && draftText) docs.push({ id: 'draft', source: drafts.label, text: draftText });
    if (docs.length > 0 && shape.links.trim()) docs.push({ id: 'links', kind: 'links', text: shape.links });
    return wrapDocuments(docs) ?? '';
  }
  const parts = [UNTAGGED_HEAD];
  for (let start = 0; start < blocks.length; ) {
    const name = blocks[start]!.documentName;
    let end = start;
    while (end < blocks.length && blocks[end]!.documentName === name) end += 1;
    const group = blocks.slice(start, end);
    const chunks = group.reduce((total, block) => total + Math.max(1, block.chunkIds.length), 0);
    parts.push(`\n--- Document: ${name} (${chunks} relevant chunks) ---`);
    for (const block of group) {
      const header = headerOf(block);
      parts.push(header !== undefined ? `${header}\n${block.text}` : block.text);
    }
    start = end;
  }
  if (drafts && draftText) parts.push(`\n--- ${drafts.label} ---`, draftText);
  parts.push(UNTAGGED_END);
  if (shape.links) parts.push(shape.links);
  return parts.join('\n\n');
}

/** The tokens of a batch's frame without any block: notice, element and reminder (tagged) or the legacy markers, plus links. */
function frameTokens(shape: RefineContextShape): number {
  if (!shape.tagged) return countContextTokens([UNTAGGED_HEAD, UNTAGGED_END, ...(shape.links ? [shape.links] : [])].join('\n\n'));
  const linksDoc = shape.links.trim() ? wrapDocuments([{ id: 'links', kind: 'links', text: shape.links }]) : null;
  return countContextTokens(linksDoc ?? [REFERENCE_NOTICE, '<documents>', '</documents>', REFERENCE_REMINDER].join('\n'));
}

function blockKey(block: Pick<ContextBlock, 'alias' | 'chunkIds' | 'documentId'>): string {
  return `${block.alias ?? ''}\u0000${block.documentId}\u0000${block.chunkIds.join(',')}`;
}

/** Retrieval rank of each block: the best rank among its chunks in the ranked list; unranked blocks keep their render order last. */
function rankBlocks(blocks: readonly ContextBlock[], rankedChunkIds: readonly string[]): ContextBlock[] {
  const rank = new Map<string, number>();
  rankedChunkIds.forEach((id, index) => {
    if (!rank.has(id)) rank.set(id, index);
  });
  const keyed = blocks.map((block, index) => ({
    block,
    index,
    rank: Math.min(...block.chunkIds.map((id) => rank.get(id) ?? Number.POSITIVE_INFINITY), Number.POSITIVE_INFINITY),
  }));
  keyed.sort((x, y) => (x.rank === y.rank ? x.index - y.index : x.rank - y.rank));
  return keyed.map((entry) => entry.block);
}

export type PreparedRefine =
  | { kind: 'single' }
  | {
      kind: 'refine';
      /** Rank-ordered batches, at most refine_max_calls. */
      batches: ContextBlock[][];
      droppedDocuments: number;
      /** The first batch rendered: the turn's context when refine does not run (truncate). */
      truncateContext: string;
      /** False when re-rendering all blocks does not reproduce the assembled context; the caller then stays on truncate. */
      faithful: boolean;
      /** Renders a batch in the assembly's render order, with the drafts block when there are drafts. */
      render: (blocks: readonly ContextBlock[], drafts: readonly string[], language: string) => string;
    };

/**
 * 05.2.1 WR-06: when refine does not produce the answer, the model saw the first batch only, so the turn's citation aliases,
 * blocks and documents are narrowed to that batch. Image blocks and documents with an image stay (source_images unchanged).
 */
export function narrowToFirstBatch<D extends { id: string; image_url?: string | null }>(
  prepared: Extract<PreparedRefine, { kind: 'refine' }>,
  state: { blocks: readonly ContextBlock[]; usedDocuments: readonly D[] },
): { aliases: Set<string>; blocks: ContextBlock[]; usedDocuments: D[] } {
  const first = prepared.batches[0] ?? [];
  const aliases = new Set(first.flatMap((block) => (block.alias && !block.isImage ? [block.alias] : [])));
  const firstKeys = new Set(first.map((block) => blockKey(block)));
  const blocks = state.blocks.filter((block) => block.isImage || firstKeys.has(blockKey(block)));
  const documentIds = new Set(blocks.map((block) => block.documentId));
  const usedDocuments = state.usedDocuments.filter((doc) => documentIds.has(doc.id) || Boolean(doc.image_url));
  return { aliases, blocks, usedDocuments };
}

export interface PrepareRefineInput {
  /** The context as retrieval assembled it with the enlarged document budget. */
  context: string;
  /** RetrievalResult.blocks, in render order, labelled once over all of them. */
  blocks: readonly ContextBlock[];
  /** Chunk ids in retrieval rank order (RetrievalResult.candidates). */
  rankedChunkIds: readonly string[];
  /** One request's document budget in raw counter tokens (PromptBudgetPlan.packingBudget). */
  packingBudget: number;
  flaggedChunkIds?: Iterable<string>;
  maxCalls?: number;
}

/** D-85: decides whether the assembled evidence fits one request (single) or is split into refine batches. */
export function prepareRefine(input: PrepareRefineInput): PreparedRefine {
  const budget = Math.max(0, Math.floor(input.packingBudget));
  if (input.blocks.length === 0 || countContextTokens(input.context) <= budget) return { kind: 'single' };
  const shape = refineContextShape(input.context, input.flaggedChunkIds);
  const renderOrder = new Map(input.blocks.map((block, index) => [blockKey(block), index]));
  const inRenderOrder = (batch: readonly ContextBlock[]) =>
    [...batch].sort((x, y) => (renderOrder.get(blockKey(x)) ?? 0) - (renderOrder.get(blockKey(y)) ?? 0));
  const overhead = frameTokens(shape);
  const estimate = (block: ContextBlock) => Math.max(1, countContextTokens(renderRefineContext([block], shape, null)) - overhead);
  const split = splitIntoBatches(rankBlocks(input.blocks, input.rankedChunkIds), Math.max(1, budget - overhead), callLimit(input.maxCalls), {
    estimate,
  });
  const render = (blocks: readonly ContextBlock[], drafts: readonly string[], language: string) =>
    renderRefineContext(
      inRenderOrder(blocks),
      shape,
      drafts.length > 0 ? { label: fixedText('labels.earlier_draft', language), texts: drafts } : null,
    );
  return {
    kind: 'refine',
    batches: split.batches,
    droppedDocuments: split.droppedDocuments,
    truncateContext: renderRefineContext(inRenderOrder(split.batches[0] ?? []), shape, null),
    faithful: renderRefineContext(input.blocks, shape, null) === input.context,
    render,
  };
}

/**
 * The built request with its document part replaced: the first system message whose text holds `from` gets `to` in its place,
 * once, every other message is kept as it is. Null when no system message holds `from` (the caller stays on truncate).
 */
export function swapDocuments<M extends BudgetMessage>(messages: readonly M[], from: string, to: string): M[] | null {
  if (!from) return null;
  const index = messages.findIndex((message) => message.role === 'system' && typeof message.content === 'string' && message.content.includes(from));
  if (index < 0) return null;
  const content = messages[index]!.content as string;
  const at = content.indexOf(from);
  const swapped = { ...messages[index]!, content: `${content.slice(0, at)}${to}${content.slice(at + from.length)}` };
  return messages.map((message, i) => (i === index ? swapped : message));
}

export type RefineFallbackReason = 'single_batch' | 'request_too_large' | 'draft_failed' | 'render_mismatch';

export type RefineOutcome<S> =
  | { mode: 'refine'; calls: number; droppedDocuments: number; drafts: number; stream: S }
  | { mode: 'fallback_truncate'; calls: number; droppedDocuments: number; reason: RefineFallbackReason };

export interface RefineInput<R extends RefineRequest, S, B> {
  /** Rank-ordered batches (splitIntoBatches); the last is answered by the streamed call. */
  batches: readonly (readonly B[])[];
  question: string;
  /** Builds one request from a batch and the drafts so far (none for an intermediate call). */
  buildRequest: (part: { blocks: readonly B[]; drafts: readonly string[] }) => R;
  /** True when the request fits the model window (D-84). */
  fits: (request: R) => boolean;
  /** One non-streamed call (generateText); its text is the draft. Never shown, never stored (T-05.2.1-58). */
  generateDraft: (request: R, index: number) => Promise<string>;
  /** The one streamed call. */
  streamFinal: (request: R) => Promise<S> | S;
  maxCalls?: number;
}

function sendable<R extends RefineRequest>(request: R, question: string, fits: (request: R) => boolean): boolean {
  try {
    assertQuestionLast(request.messages, question);
  } catch {
    return false;
  }
  return fits(request);
}

/**
 * D-85: the refine sequence. Every intermediate request is checked before the first call; any check or draft failure returns
 * fallback_truncate and calls nothing else (the caller sends its truncate request). The final request drops the last batch's
 * lowest-ranked blocks until it fits next to the drafts; if nothing fits it falls back too.
 */
export async function runRefine<R extends RefineRequest, S, B>(input: RefineInput<R, S, B>): Promise<RefineOutcome<S>> {
  const limit = callLimit(input.maxCalls);
  const batches = input.batches.slice(0, limit);
  let dropped = input.batches.slice(limit).reduce((total, batch) => total + batch.length, 0);
  if (batches.length < 2) return { mode: 'fallback_truncate', calls: 0, droppedDocuments: dropped, reason: 'single_batch' };

  const intermediate = batches.slice(0, -1).map((blocks) => input.buildRequest({ blocks, drafts: [] }));
  if (!intermediate.every((request) => sendable(request, input.question, input.fits))) {
    return { mode: 'fallback_truncate', calls: 0, droppedDocuments: dropped, reason: 'request_too_large' };
  }

  let calls = 0;
  const drafts: string[] = [];
  for (const [index, request] of intermediate.entries()) {
    calls += 1;
    try {
      drafts.push(await input.generateDraft(request, index));
    } catch {
      return { mode: 'fallback_truncate', calls, droppedDocuments: dropped, reason: 'draft_failed' };
    }
  }

  const usable = drafts.map(cleanDraft).filter((text) => text.length > 0);
  const last = [...batches.at(-1)!];
  let final = input.buildRequest({ blocks: last, drafts: usable });
  while (!sendable(final, input.question, input.fits)) {
    if (last.length === 0) return { mode: 'fallback_truncate', calls, droppedDocuments: dropped, reason: 'request_too_large' };
    last.pop();
    dropped += 1;
    final = input.buildRequest({ blocks: last, drafts: usable });
  }
  calls += 1;
  const stream = await input.streamFinal(final);
  return { mode: 'refine', calls, droppedDocuments: dropped, drafts: usable.length, stream };
}
