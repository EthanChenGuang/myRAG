import { blockSplitterForIngest } from '@/lib/rag/lang/sentences';
import { enrichChunkWithURLs } from '@/lib/url-extractor';
import { chunkLexicalText } from '../lexical/chunk-text';
import { ATTRIBUTE_HEADER_STAMP_KEY, ATTRIBUTE_HEADER_STAMP_NONE } from './attributes/header';
import { lexicalStampMetadata, type IngestLexical } from './lexical-options';
import { withEffectiveHeader, type ChunkerConfig } from './chunkers';
import { chunkParentChild } from './chunkers/parent-child';
import { sectionOutlineStamp, type SectionOutlineInput, type SectionOutlineReport } from './outline';
import { contentHash } from './hash';
import { effectiveTableHeader } from './routing/effective-settings';
import { buildEmbeddingText, EMBEDDING_TEXT_VERSION } from './text/embedding-text';
import type {
  ChunkingProfileRow,
  IngestWriter,
  ProfileChildWrite,
  ProfileParentWrite,
  ProfileVectors,
  WriteProfileChunksResult,
} from './writer';

export type { ChunkingProfileRow, ProfileChildWrite, ProfileParentWrite };

/** What building a profile's chunks needs of the document: its name, the processing profile's chunker and the embedding header line. */
export interface ProfileDocument {
  filename: string;
  /** The chunker of the document's processing profile; its kind and clause data decide how parents are cut. */
  chunker: ChunkerConfig;
  templateHeader?: string;
  /** RAG_LANGUAGE_AWARE_INGEST: `on` splits each block at its own language's sentence ends (D-15); off or absent is today's splitter. */
  languageAwareIngest?: 'off' | 'on';
  /** RAG_TABLE_HEADER_REPEAT (D-19, D-20); `profile` or absent reads the processing profile's repeat_table_header. */
  tableHeaderRepeat?: 'profile' | 'always';
  /** The document's lexical options and stamps (plan 04.2-19); absent: default options and LEXICAL_VERSION. */
  lexical?: IngestLexical;
  /**
   * TPL-05 (D-26, D-27): the document's stored attribute header and stamp while RAG_ATTRIBUTE_HEADER is effectively on; null when it is on
   * and the document has no stamped header (the chunks get the clearing value); absent while it is off (today's output).
   */
  attributeHeader?: { header: string; stamp: string | null } | null;
  /** RAG_SECTION_OUTLINES: the loaded outlines and the document's tenant key; absent or null is today's cut. */
  sectionOutline?: SectionOutlineInput | null;
  /** RAG_SECTION_PATH_FIT: shorten a section path that leaves no room for content; absent or false is today's cut. */
  sectionPathFit?: boolean;
}

export interface BuiltProfileChunks {
  /** Parents are stored as they are cut: no lexical text and no embedding. */
  parents: ProfileParentWrite[];
  /** Only children are indexed: each carries lexical_text, and embeddingTexts[i] is the text to embed for children[i]. */
  children: ProfileChildWrite[];
  embeddingTexts: string[];
  warnings: string[];
  /** Set only when a section outline cut the Markdown. */
  sectionOutline?: SectionOutlineReport;
}

/** The live non-legacy profiles (building, ready or active) grouped by the doc type they belong to. Retired profiles and `legacy` are left out. */
export function liveProfilesByDocType(rows: readonly ChunkingProfileRow[]): Map<string, ChunkingProfileRow[]> {
  const grouped = new Map<string, ChunkingProfileRow[]>();
  for (const row of rows) {
    if (row.id === 'legacy' || row.status === 'retired') continue;
    const list = grouped.get(row.docType);
    if (list) list.push(row);
    else grouped.set(row.docType, [row]);
  }
  return grouped;
}

/**
 * Cuts the parse Markdown into the parents and children of a chunking profile (D-20). Children get lexical_text (chunkLexicalText), the
 * normalised content hash, URL metadata and the lexical version, like the chunks of the legacy path, and the text to embed from the Phase 3
 * builder. Pure: nothing is read or written.
 */
export function buildProfileChunks(document: ProfileDocument, parseMarkdown: string, profile: ChunkingProfileRow): BuiltProfileChunks {
  const cut = chunkParentChild(
    parseMarkdown,
    { childTokens: profile.childTokens, parentMode: profile.parentMode, parentTokens: profile.parentTokens },
    withEffectiveHeader(document.chunker, document.tableHeaderRepeat),
    blockSplitterForIngest(document.languageAwareIngest),
    {
      carryTableHeader: effectiveTableHeader(document.tableHeaderRepeat, document.chunker).carryTableHeader,
      ...(document.sectionPathFit === true ? { sectionPathFit: true } : {}),
    },
    document.sectionOutline ?? null,
  );
  const outlineStamp = cut.sectionOutline ? { section_outline: sectionOutlineStamp(cut.sectionOutline) } : null;
  const parents: ProfileParentWrite[] = cut.parents.map((parent) => ({
    parent_index: parent.parent_index,
    section_path: parent.section_path,
    content: parent.content,
    token_count: parent.token_count,
  }));
  const embeddingTexts: string[] = [];
  const stamps = lexicalStampMetadata(document.lexical);
  const attribute = document.attributeHeader;
  const headerStamp =
    attribute === undefined ? {} : { [ATTRIBUTE_HEADER_STAMP_KEY]: attribute === null ? ATTRIBUTE_HEADER_STAMP_NONE : (attribute.stamp ?? ATTRIBUTE_HEADER_STAMP_NONE) };
  const attributeHeader = attribute ? attribute.header : undefined;
  const children = cut.children.map((child, index): ProfileChildWrite => {
    embeddingTexts.push(
      buildEmbeddingText({
        section_path: child.section_path,
        content: child.content,
        template_header: document.templateHeader,
        ...(attributeHeader !== undefined ? { attribute_header: attributeHeader } : {}),
      }),
    );
    return {
      content: child.content,
      chunk_index: index,
      parent_index: child.parent_index,
      section_path: child.section_path,
      chunk_kind: child.chunk_kind,
      embedding_text_version: EMBEDDING_TEXT_VERSION,
      page_start: child.page_start,
      page_end: child.page_end,
      content_hash: contentHash(child.content),
      lexical_text: chunkLexicalText({
        sectionPath: child.section_path,
        content: child.content,
        chunkKind: child.chunk_kind,
        metadata: child.metadata,
        documentFilename: document.filename,
        ...(attributeHeader ? { attributeHeader } : {}),
      }, document.lexical?.resolved.options),
      metadata: {
        ...(enrichChunkWithURLs(child.content, child.metadata) as Record<string, unknown>),
        document_title: document.filename,
        chunk_index: index,
        chunk_position: index + 1,
        total_chunks: cut.children.length,
        ...stamps,
        ...headerStamp,
        ...outlineStamp,
      },
    };
  });
  const built: BuiltProfileChunks = { parents, children, embeddingTexts, warnings: cut.warnings };
  if (cut.sectionOutline) built.sectionOutline = cut.sectionOutline;
  return built;
}

/** About 1 MB of JSON per writer call, vectors included, so no single statement runs into the database's statement timeout. */
export const PROFILE_WRITE_MAX_BYTES = 1_000_000;
/** The JSON size of one vector dimension, as the legacy chunk batches count it. */
export const BYTES_PER_VECTOR_DIM = 20;

/** One writer call of a profile: a run of parents (possibly none) and the children [childStart, childEnd) (possibly none). */
export interface ProfileWriteCall {
  parents: ProfileParentWrite[];
  childStart: number;
  childEnd: number;
}

const jsonBytes = (value: unknown): number => Buffer.byteLength(JSON.stringify(value), 'utf8');

/**
 * Splits a profile's write into calls of about maxBytes each (vectors counted at vectorBytes per child). A profile that fits is one call,
 * as before. Otherwise the parents go first (in parent-only calls when they do not fit beside the first children), since a child may only
 * name a parent already written, and the children follow; only the last call is final. Pure and deterministic, so a resumed run makes the
 * same plan and can skip the calls an earlier attempt finished.
 */
export function planProfileWrites(built: Pick<BuiltProfileChunks, 'parents' | 'children'>, vectorBytes: number, maxBytes = PROFILE_WRITE_MAX_BYTES): ProfileWriteCall[] {
  const parentBytes = built.parents.reduce((sum, parent) => sum + jsonBytes(parent), 0);
  const calls: ProfileWriteCall[] = [];
  let leadParents: ProfileParentWrite[] = built.parents;
  if (parentBytes > maxBytes) {
    let current: ProfileParentWrite[] = [];
    let bytes = 0;
    for (const parent of built.parents) {
      const size = jsonBytes(parent);
      if (current.length > 0 && bytes + size > maxBytes) {
        calls.push({ parents: current, childStart: 0, childEnd: 0 });
        current = [];
        bytes = 0;
      }
      current.push(parent);
      bytes += size;
    }
    if (current.length > 0) calls.push({ parents: current, childStart: 0, childEnd: 0 });
    leadParents = [];
  }
  let bytes = leadParents === built.parents ? parentBytes : 0;
  let childStart = 0;
  let parents = leadParents;
  for (let index = 0; index < built.children.length; index += 1) {
    const size = jsonBytes(built.children[index]) + vectorBytes;
    if (index > childStart && bytes + size > maxBytes) {
      calls.push({ parents, childStart, childEnd: index });
      parents = [];
      childStart = index;
      bytes = 0;
    }
    bytes += size;
  }
  if (built.children.length > 0 || calls.length === 0) calls.push({ parents, childStart, childEnd: built.children.length });
  return calls;
}

/** The vectors of children [start, end) of every embedding profile. */
export function sliceProfileVectors(embeddings: Record<string, ProfileVectors> | null, start: number, end: number): Record<string, ProfileVectors> | null {
  if (embeddings === null) return null;
  const sliced: Record<string, ProfileVectors> = {};
  for (const [id, value] of Object.entries(embeddings)) {
    sliced[id] = Array.isArray(value) ? value.slice(start, end) : { vectors: value.vectors.slice(start, end), host: value.host };
  }
  return sliced;
}

/** Sends one planned call; final on the plan's last call, with the profile's whole child count. */
export function writeProfileCall(
  writer: Pick<IngestWriter, 'writeProfileChunks'>,
  documentId: string,
  profileId: string,
  built: Pick<BuiltProfileChunks, 'children'>,
  call: ProfileWriteCall,
  final: boolean,
  embeddings: Record<string, ProfileVectors> | null,
): Promise<WriteProfileChunksResult> {
  return writer.writeProfileChunks(documentId, {
    profileId,
    parents: call.parents,
    children: built.children.slice(call.childStart, call.childEnd),
    embeddings: call.childEnd > call.childStart ? embeddings : null,
    final,
    total: built.children.length,
  });
}

/**
 * Writes one profile's parents, children and vectors through the ingest writer, the only caller of the rag_* writer functions, in calls of
 * about 1 MB (planProfileWrites): each call is its own transaction for the writer's tenant, and only the last removes what a smaller rewrite
 * left behind. A profile that fits is written in one call, as before.
 */
export async function writeProfileChunks(
  writer: Pick<IngestWriter, 'writeProfileChunks'>,
  documentId: string,
  profileId: string,
  built: BuiltProfileChunks,
  embeddings: Record<string, ProfileVectors> | null,
): Promise<WriteProfileChunksResult> {
  const plan = planProfileWrites(built, vectorBytesOf(embeddings));
  const total: WriteProfileChunksResult = { parentsWritten: 0, childrenWritten: 0, parentsDeleted: 0, childrenDeleted: 0 };
  for (const [index, call] of plan.entries()) {
    const result = await writeProfileCall(writer, documentId, profileId, built, call, index === plan.length - 1, sliceProfileVectors(embeddings, call.childStart, call.childEnd));
    total.parentsWritten += result.parentsWritten;
    total.childrenWritten += result.childrenWritten;
    total.parentsDeleted += result.parentsDeleted;
    total.childrenDeleted += result.childrenDeleted;
  }
  return total;
}

function vectorBytesOf(embeddings: Record<string, ProfileVectors> | null): number {
  if (embeddings === null) return 0;
  let bytes = 0;
  for (const value of Object.values(embeddings)) {
    const vectors = Array.isArray(value) ? value : value.vectors;
    const dims = vectors.find((vector) => Array.isArray(vector))?.length ?? 0;
    bytes += dims * BYTES_PER_VECTOR_DIM;
  }
  return bytes;
}
