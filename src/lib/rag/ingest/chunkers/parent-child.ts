import { legacyBlockSplitter, type BlockSplitter } from '@/lib/rag/lang/sentences';
import { outlineMarkdown, type SectionOutlineInput, type SectionOutlineReport } from '../outline';
import { countTokens } from '../text/tokens';
import type { ChunkDraft } from '../types';
import { CHUNKERS, ChunkerUnavailableError, type ChunkerConfig } from './index';
import { chunkMarkdownSections, fitSectionPath, type MarkdownChunkOptions } from './markdown-sections';
import { carryTableHeaders, markCarriedChunks, type TableHeaderCarry } from './markdown-tables';
import { chunkTableSection } from './table-aware';

export interface ParentChildProfile {
  childTokens: number;
  parentMode: 'none' | 'structure' | 'fixed';
  /** Required for structure and fixed; the cap of a parent in tokens of its embedding text. */
  parentTokens: number | null;
}

export interface ParentDraft {
  parent_index: number;
  section_path: string[];
  content: string;
  token_count: number;
}

export interface ChildDraft extends ChunkDraft {
  /** Null only for a profile without parents. */
  parent_index: number | null;
}

export interface ParentChildTableOptions {
  /** D-20 (RAG_TABLE_HEADER_REPEAT=always): header-less continuation tables take the previous header before parents are cut. */
  carryTableHeader?: boolean;
  /** RAG_SECTION_PATH_FIT: parents and children shorten a section path that leaves no room for content; absent or false is today's cut. */
  sectionPathFit?: boolean;
}

export interface ParentChildResult {
  parents: ParentDraft[];
  children: ChildDraft[];
  warnings: string[];
  /** RAG_SECTION_OUTLINES: set only when an outline cut the Markdown. */
  sectionOutline?: SectionOutlineReport;
}

function parentCap(profile: ParentChildProfile): number {
  const cap = profile.parentTokens;
  if (cap === null || !Number.isInteger(cap) || cap < profile.childTokens) {
    throw new RangeError('[Ingest] parentTokens must be an integer of at least childTokens');
  }
  return cap;
}

/** Whole sections, clauses or tables up to the cap, cut by the chunker kind the processing profile names. */
function structureParents(
  markdown: string,
  chunker: ChunkerConfig,
  cap: number,
  sentences: BlockSplitter,
  sectionPathFit: boolean,
): { drafts: ChunkDraft[]; warnings: string[] } {
  const chunk = CHUNKERS[chunker.kind];
  if (!chunk) throw new ChunkerUnavailableError(chunker.kind);
  const result = chunk(markdown, { ...chunker, max_tokens: cap, overlap_tokens: 0, min_chunk_tokens: 0 }, sentences, sectionPathFit);
  return { drafts: result.captionOnly === true ? [] : result.chunks, warnings: result.warnings };
}

/** Windows of at most `cap` tokens that end at sentence boundaries and stay inside one heading section; a window that starts inside a table repeats its header. */
function fixedParents(markdown: string, cap: number, sentences: BlockSplitter, sectionPathFit: boolean): ChunkDraft[] {
  return chunkMarkdownSections(markdown, { maxTokens: cap, overlapTokens: 0, minChunkTokens: 0, repeatTableHeader: true, sentences, sectionPathFit });
}

/** Children of one parent: text packed to the child budget, tables by whole rows with the header row repeated. */
function childrenOf(parent: ParentDraft, options: MarkdownChunkOptions, warnings: Set<string>): ChunkDraft[] {
  return chunkTableSection(childPathOf(parent, options), parent.content.split('\n'), options, warnings);
}

/** The parent's section path for its children: fitted to the child budget under RAG_SECTION_PATH_FIT, else unchanged. */
function childPathOf(parent: ParentDraft, options: MarkdownChunkOptions): string[] {
  return options.sectionPathFit === true ? fitSectionPath(parent.section_path, options.maxTokens) : parent.section_path;
}

/**
 * Cuts a parsed document into parents and children (CHK-03). Parents come from the processing profile's chunker in structure mode (its
 * sections, clauses or tables, capped at parentTokens) or are parentTokens windows in fixed mode. Each parent is then cut into children of at
 * most childTokens, measured on the embedding text, that never split a table row and repeat a table header when a table is cut. Children carry
 * the section path of their parent. The chunker kind comes from the processing profile data (a ChunkerConfig); no document type is compared here.
 * `sentences` picks the sentence splitter of each over-long block for parents and children alike (D-15); absent, the legacy shared set.
 * A section outline that applies normalizes the Markdown first, so structure parents are whole outline sections.
 */
export function chunkParentChild(
  markdown: string,
  profile: ParentChildProfile,
  chunker: ChunkerConfig,
  sentences: BlockSplitter = legacyBlockSplitter,
  tables: ParentChildTableOptions = {},
  sectionOutline: SectionOutlineInput | null = null,
): ParentChildResult {
  const outlined = outlineMarkdown(markdown, chunker.kind, sectionOutline);
  markdown = outlined.markdown;
  const withOutline = (result: ParentChildResult): ParentChildResult =>
    outlined.report === null ? result : { ...result, sectionOutline: outlined.report };
  const carry: TableHeaderCarry | null = tables.carryTableHeader === true ? carryTableHeaders(markdown) : null;
  if (carry !== null) markdown = carry.markdown;
  const mark = <T extends ChunkDraft>(drafts: T[]): T[] => (carry === null ? drafts : markCarriedChunks(drafts, carry));
  const warnings = new Set<string>();
  const childOptions: MarkdownChunkOptions = {
    maxTokens: profile.childTokens,
    overlapTokens: 0,
    minChunkTokens: Math.min(chunker.min_chunk_tokens, Math.floor(profile.childTokens / 2)),
    repeatTableHeader: true,
    sentences,
    sectionPathFit: tables.sectionPathFit === true,
  };
  const sectionPathFit = childOptions.sectionPathFit === true;

  if (profile.parentMode === 'none') {
    const chunk = CHUNKERS[chunker.kind];
    if (!chunk) throw new ChunkerUnavailableError(chunker.kind);
    const result = chunk(markdown, {
      ...chunker,
      max_tokens: profile.childTokens,
      overlap_tokens: 0,
      min_chunk_tokens: childOptions.minChunkTokens,
      repeat_table_header: true,
    }, sentences, sectionPathFit);
    for (const warning of result.warnings) warnings.add(warning);
    const children = result.captionOnly === true ? [] : mark(result.chunks.map((draft): ChildDraft => ({ ...draft, section_path: [...draft.section_path], parent_index: null })));
    return withOutline({ parents: [], children, warnings: [...warnings] });
  }

  const cap = parentCap(profile);
  let drafts: ChunkDraft[];
  if (profile.parentMode === 'structure') {
    const built = structureParents(markdown, chunker, cap, sentences, sectionPathFit);
    drafts = built.drafts;
    for (const warning of built.warnings) warnings.add(warning);
  } else {
    drafts = fixedParents(markdown, cap, sentences, sectionPathFit);
  }

  const parents: ParentDraft[] = [];
  for (const draft of drafts) {
    if (draft.content.trim() === '') continue;
    parents.push({
      parent_index: parents.length,
      section_path: [...draft.section_path],
      content: draft.content,
      token_count: countTokens(draft.content),
    });
  }

  const children: ChildDraft[] = [];
  for (const parent of parents) {
    const childPath = childPathOf(parent, childOptions);
    for (const draft of childrenOf(parent, childOptions, warnings)) {
      children.push({ ...draft, section_path: [...childPath], parent_index: parent.parent_index });
    }
  }
  return withOutline({ parents, children: mark(children), warnings: [...warnings] });
}
