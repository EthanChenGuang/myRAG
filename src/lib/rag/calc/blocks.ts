/**
 * 05.2.1 WR-03: the calculation blocks of a turn, each with the language of its chunks, so operands are read with the
 * block's own number format. A block whose chunks carry no language gets null (the check then tries the answer language
 * and the enabled languages).
 */
import { getLanguageSettings } from '../lang/settings';
import type { CalcTrace } from '@/lib/rag-eval/contracts.generated';
import type { CalcBlock } from './check-step';

interface BlockLike {
  alias: string | null;
  text: string;
  isImage: boolean;
  chunkIds: readonly string[];
  documentName?: string;
}

interface ChunkLike {
  chunk_id: string;
  language?: string | null;
}

export interface RetrievalLike {
  blocks?: readonly BlockLike[];
  relevantChunks?: readonly ChunkLike[];
  candidates?: readonly ChunkLike[];
}

export function calcBlocksFromRetrieval(result: RetrievalLike | null | undefined): CalcBlock[] {
  if (!result?.blocks) return [];
  const languageById = new Map<string, string>();
  for (const chunk of [...(result.candidates ?? []), ...(result.relevantChunks ?? [])]) {
    if (typeof chunk.language === 'string' && chunk.language) languageById.set(chunk.chunk_id, chunk.language);
  }
  const out: CalcBlock[] = [];
  for (const block of result.blocks) {
    if (block.isImage || !block.alias) continue;
    let language: string | null = null;
    for (const id of block.chunkIds) {
      const found = languageById.get(id);
      if (found) {
        language = found;
        break;
      }
    }
    out.push({ alias: block.alias, text: block.text, language, ...(block.documentName ? { documentName: block.documentName } : {}) });
  }
  return out;
}

/** WR-03: the enabled languages, tried after the answer language for a block without a language; [] when unconfigured. */
export function calcFallbackLanguages(): string[] {
  try {
    const settings = getLanguageSettings();
    return settings.configured ? [...settings.languages] : [];
  } catch {
    return [];
  }
}

/** WR-02: the operand sources the calculate tool checks against, from the turn's calculation blocks. */
export function calcToolSources(
  blocks: readonly CalcBlock[] | (() => readonly CalcBlock[]),
  question: string,
  answerLanguage: string,
) {
  // A getter is read on every call, so a turn whose blocks are narrowed later (refine fallback, WR-06) checks the narrowed set
  const current = () => (typeof blocks === 'function' ? blocks() : blocks);
  const find = (alias: string) => current().find((block) => block.alias === alias);
  return {
    blockText: (alias: string) => find(alias)?.text ?? null,
    blockLanguage: (alias: string) => find(alias)?.language ?? null,
    question,
    answerLanguage,
    fallbackLanguages: calcFallbackLanguages(),
  };
}

const MAX_REVIEW_IDS = 50;

/**
 * 05.2.1 WR-07: the ids a calc review item carries: the blocks the traces' chunk operands name (every block when none is
 * named), at most 50 chunk ids and 50 document ids, the limit of rag_enqueue_review_item.
 */
export function calcReviewIds(
  blocks: ReadonlyArray<{ alias: string | null; chunkIds: readonly string[]; documentId: string }>,
  traces: readonly CalcTrace[],
): { sourceChunkIds: string[]; documentIds: string[] } {
  const named = new Set<string>();
  for (const trace of traces) {
    for (const operand of trace.request?.operands ?? []) {
      if (operand.source?.kind === 'chunk' && typeof operand.source.alias === 'string') named.add(operand.source.alias);
    }
  }
  const used = named.size > 0 ? blocks.filter((block) => block.alias !== null && named.has(block.alias)) : blocks;
  const chosen = used.length > 0 ? used : blocks;
  return {
    sourceChunkIds: [...new Set(chosen.flatMap((block) => block.chunkIds))].slice(0, MAX_REVIEW_IDS),
    documentIds: [...new Set(chosen.map((block) => block.documentId))].slice(0, MAX_REVIEW_IDS),
  };
}
