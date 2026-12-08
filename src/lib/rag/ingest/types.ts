import type { DocTypeDetection, HiddenTextReport, ParseResult, UploadApproval } from '@/lib/rag-eval/contracts.generated';
import type { TenantScope } from '../tenant/scope';
import type { TraceCollector } from '../trace/collector';
import type { IngestConfig } from './config';
import type { IngestLexical } from './lexical-options';
import type { IngestDeps } from './deps';
import type { DocType, ProcessingProfile } from './profiles/load';
import type { StateStore } from './state-store';
import type { IngestWriter } from './writer';
import type { SectionOutlineReport } from './outline/schema';
import type { ImportValidity } from './versions/import-validity';

export type { DocType, ProcessingProfile };

export const INGEST_SOURCES = ['chat_upload', 'config_upload', 'nango', 'scraper', 'image_upload', 'ai_to_rag'] as const;
export type IngestSource = (typeof INGEST_SOURCES)[number];

export type StageName =
  | 'identify'
  | 'file_hash_dedup'
  | 'store_original'
  | 'parse'
  | 'content_hash_dedup'
  | 'scan_injection'
  | 'chunk'
  | 'enrich'
  | 'extract'
  | 'images'
  | 'embed'
  | 'write'
  | 'publish';

export type DocTypeOrigin = 'picked' | 'source_default' | 'tenant_default' | 'auto' | 'fallback';

/** What the source says about the document it hands over; written to the document row right after the version begins. */
export interface IngestOrigin {
  sourceProvider?: string;
  sourceFileId?: string;
  sourceConnectionId?: string;
  metadata?: Record<string, string>;
}

export interface IngestOptions {
  origin?: IngestOrigin;
  /** Image uploads only: the public URL of the stored picture, written to the chunk metadata so the chat can show it. */
  imageUrl?: string;
  /** Image uploads only: the free text the uploader gave the picture, kept as plain metadata. */
  imageContext?: string;
  /** Nango sync only: the connection and folder the file came from, which the admin doc-type defaults can name. */
  nangoConnectionId?: string;
  nangoFolderId?: string;
  [key: string]: unknown;
}

/**
 * Set by changeDocumentType alone (the admin type change): the run starts a new version of a file whose bytes did not change, so the
 * file-hash and content-hash skips do not apply, and it may start from the stored parse output of an earlier version of the same lineage.
 * A user upload never sets it. It is kept in the saved state, so a resumed run knows it too.
 */
export interface TypeChangeState {
  /** The version whose parse.md (and chunks.json, docling.json) this run starts from; null: parse the stored original. */
  reuseParseOfVersion: number | null;
  /** parser_used and parser_version of that version, kept on the new row when its parse output is reused. */
  reusedParser: { parser: 'docling' | 'llamaparse' | 'text'; version: string } | null;
  /** The version replaced had its hidden spans removed (metadata.hidden_text_sanitized): only its sanitized parse.md and chunks.json may be reused, never docling.json or the original. */
  sanitizedParse?: boolean;
}

interface IngestInputBase {
  scope: TenantScope;
  source: IngestSource;
  sourceKey: string;
  filename: string;
  mimeType: string;
  /** The type picked for the file, or 'auto' to detect it. Absent: the admin defaults decide. */
  docType?: DocType | 'auto';
  /**
   * Scope tags the uploader chose (dimension:value, D-40), already checked by validateUploadScopes in the route. Stored on the document
   * once its row exists and before any chunk is written. Absent: no tag is written, as today.
   */
  scopes?: string[];
  /**
   * Attribute values for the document (D-23), already checked by the caller against the tenant's attribute schema. They never enter logs,
   * traces, stage details or the job settings snapshot; only counts and code words may. Absent: no attribute is written.
   */
  attributes?: IngestAttributeValues;
  /**
   * The document this upload replaces ("Replaces…", D-41), already checked by validateUploadReplaces in the route: a current document of
   * the same tenant outside the upload's lineage. Recorded on the version at publish; after publish it is raised as a supersession
   * candidate (confirmed at once for an admin of the tenant). Absent, or with RAG_SUPERSESSION_DETECT=off: nothing is recorded.
   */
  replacesDocumentId?: string;
  /**
   * The access label the uploader chose (D-16), already checked by uploadAccessKeys in the route: ['all'] or sorted g:<group> keys (a
   * connector may pass u:<owner>). Written on the version right after it begins and before any chunk or publish, for the whole lineage.
   * Absent means untouched: the default, or the label a new version inherits from its lineage (D-19).
   */
  accessKeys?: readonly string[];
  /**
   * Validity supplied by an import (CAP-04): effective dates and a version label, already checked by the caller. Written on the version
   * right after it begins and before any chunk (origin import); with a date the extraction is skipped. Never in logs, traces or stage
   * details. Absent: nothing is written, as today.
   */
  importValidity?: ImportValidity;
  options?: IngestOptions;
  signal: AbortSignal;
  trace?: TraceCollector;
  /** Request budget in milliseconds from the start of the call. Defaults to DEFAULT_INGEST_DEADLINE_MS. */
  deadlineMs?: number;
  /** Admin type change only; see TypeChangeState. */
  typeChange?: TypeChangeState;
  /**
   * The server-verified uploader (the session user, or the owner of a connector's connection), for the upload-approval decision
   * (D-37). Never taken from a request body. A personal or organization scope that carries its user takes precedence over it.
   */
  uploaderId?: string | null;
}

export type IngestInput = IngestInputBase &
  ({ text: string; file?: undefined } | { file: Uint8Array; text?: undefined });

export const DEFAULT_INGEST_DEADLINE_MS = 50000;

export type IngestStatus = 'ready' | 'skipped_duplicate' | 'quarantined' | 'pending_review' | 'processing' | 'failed';

export interface IngestResult {
  status: IngestStatus;
  documentId: string | null;
  version: number | null;
  parserUsed: string | null;
  chunkCount: number;
  warnings: string[];
  duplicateOf?: string;
  reason?: string;
}

export interface IngestState {
  lastCompleted: StageName | null;
  chunkCount: number | null;
  docTypeOrigin: DocTypeOrigin | null;
  parseJob: { parser: string; jobId: string; submittedAt: string; attempt: number } | null;
  artifacts: Record<string, string>;
  docTypeDetection: { signals: string[]; refined: DocType | null; reparsed: boolean; detection?: DocTypeDetection } | null;
  quarantine: { ruleIds: string[]; released: boolean } | null;
  invoice: { extractor: string; status: string } | null;
  /** Caption progress, and for a whole image what a resumed run needs without the upload: the public URL, the context and the media type. */
  images: {
    nextIndex: number;
    captioned: number;
    imageUrl?: string;
    imageContext?: string;
    mimeType?: string;
    /** Pictures inside a document: positions of the kept pictures that were given up (bytes gone, type unsupported, caption failed), so a resumed run does not try them again. */
    skipped?: number[];
    /** Pictures inside a document: how many kept pictures are stored in the public bucket, in order. */
    uploaded?: number;
  } | null;
  embeddingTargets: string[];
  embeddingGaps: Array<{ profileId: string; chunkIndex: number }>;
  /** Present on an admin type change only; absent on every other run. */
  typeChange?: TypeChangeState;
  /** The upload-approval decision of identify (D-36, D-56); absent while RAG_UPLOAD_APPROVAL is off. A queued job takes it from its snapshot. */
  approval?: UploadApproval;
  /** A job of a batch with hold_publish (D-12): publish records the hold on the document instead of making it current. */
  publishHold?: { batchId: string };
  /** The parser version of this version's parse, kept so a resumed run can still name it in the ingestion fingerprint (D-10). */
  parserVersion?: string;
  /** The hidden-text check of this version (D-33, D-34), kept so a retried scan reuses the report and removes each span once. */
  hiddenText?: HiddenTextState;
  /** The resolved chunk-preparation rule data (D-09), snapshotted on first use so a resumed run re-chunks from it. Plain JSON only. */
  chunkPrep?: ChunkPrepSnapshot;
  /** Single-tenant runs only: the server-set uploader, so that uploader can resume the version without being an administrator. */
  uploaderId?: string;
  /** An embed stage that yielded between batches: where a resumed run continues, valid only for the same targets and chunk total. */
  embedProgress?: EmbedProgress;
  /** D-51: the Phase 3.2 span facts (codes, counts and one hash, never text); absent while every switch that produces one is off. */
  traceFacts?: IngestTraceFacts;
  /** RAG_SECTION_OUTLINES: the outline that cut this version's chunks; absent when none applied. */
  sectionOutline?: { outlineId: string; version: number };
}

/**
 * D-51: what the trace shows of the Phase 3.2 stages. enrich sets the language shares and the und count, scan_injection the outcome and
 * count of each check, publish the fingerprint hash and the approval state. Kept in the state so a queued job's trace reads them too.
 */
export interface IngestTraceFacts {
  /** Registry code to its token share of the document's detected chunks, rounded to 2 decimals. */
  language_shares?: Record<string, number>;
  und_count?: number;
  /** `<outcome>:<count>` per check, or `off`. */
  scan?: { injection: string; hidden_text: string; links: string };
  ingest_fingerprint?: string;
  /** `required`: approval applies but a scan quarantined the version, so it is not held for review. */
  approval_state?: 'not_required' | 'pending_review' | 'required';
  /** D-46 (Phase 5.2): set only while RAG_UPLOADER_HOLD is on and the uploader is held, or the lookup failed. */
  uploader_hold?: 'held' | 'check_failed';
  /** CAP-04 (Phase 9): set only while RAG_IMPORT_VALIDITY is effective and the run carries an imported date; the extraction was skipped. */
  validity?: 'import';
}

export interface EmbedProgress {
  batchesDone: number;
  written: number;
  total: number;
  targets: string[];
  gaps: Array<{ profileId: string; chunkIndex: number }>;
  /** Set once every legacy batch is written and the chunking-profile writes yielded: the profiles finished and the calls done of the next. */
  profiles?: ProfileWriteProgress;
}

export interface ProfileWriteProgress {
  done: string[];
  current?: { id: string; callsDone: number };
}

/** Attribute key to one text value or a list of text values. */
export type IngestAttributeValues = Record<string, string | string[]>;

export interface ChunkPrepBoilerplateSnapshot {
  mode: 'detect' | 'rules' | 'both';
  cleanerVersion: number;
  rulesVersion: number;
  ruleIds: Array<{ id: string; version: number }>;
  removedLineKeys: string[];
}

export interface ChunkPrepHeadingHit {
  name: string;
  level: number;
  restart: boolean;
}

export interface ChunkPrepSectionRulesSnapshot {
  ruleSetId: string;
  ruleSetVersion: number;
  /** Table-of-contents handling: a run of at least minRunLines heading lines with no body line between them is skipped. */
  toc: { skip: boolean; minRunLines: number };
  /** Keyed by the trimmed line text. */
  headingHits: Record<string, ChunkPrepHeadingHit>;
  satisfied: boolean;
}

export interface ChunkPrepSnapshot {
  fingerprint: string;
  boilerplate?: ChunkPrepBoilerplateSnapshot;
  sectionRules?: ChunkPrepSectionRulesSnapshot;
  /** Code names only. */
  warnings: string[];
  /** The size cap dropped part of the snapshot. */
  truncated: boolean;
}

export interface HiddenTextState {
  /** The original the report belongs to. */
  fileSha256: string;
  /** The sidecar's report; null when the format has no checker or the check could not run under flag. */
  report: HiddenTextReport | null;
  /** Spans of the report removed from the parse output under quarantine; the write-time assertion checks them. */
  removedSpans: string[];
  /** Spans the remover could not locate, counted on the first removal (a retry reads sanitized text). */
  unlocated: number;
  /** parse.md and chunks.json were overwritten with the sanitized text. */
  sanitized: boolean;
}

export function emptyIngestState(): IngestState {
  return {
    lastCompleted: null,
    chunkCount: null,
    docTypeOrigin: null,
    parseJob: null,
    artifacts: {},
    docTypeDetection: null,
    quarantine: null,
    invoice: null,
    images: null,
    embeddingTargets: [],
    embeddingGaps: [],
  };
}

export type ChunkKind = 'text' | 'table' | 'image' | 'invoice_header';

/** A chunk as the chunker produces it: plain content, never prefixed with its path or document name. */
export interface ChunkDraft {
  content: string;
  section_path: string[];
  chunk_kind: ChunkKind;
  page_start: number | null;
  page_end: number | null;
  metadata: Record<string, unknown>;
  /** Set by the enrich stage. */
  content_hash?: string;
  lexical_text?: string;
  /**
   * The chunk's own language (or `und`). Text chunks: set by the enrich stage only with RAG_LANGUAGE_AWARE_INGEST=on.
   * Image chunks with RAG_CAPTION_LANGUAGE=document: the language detected on the caption as written (D-23).
   */
  language?: string;
  language_confidence?: number;
  /**
   * Set by the enrich stage for a table chunk while RAG_TABLE_ROW_SERIALIZATION is on: the list separator of the block's language (D-21).
   * In memory only; the embed stage appends the row lines with it, and it is never written as a column.
   */
  table_row_separator?: string;
}

/** What a chunker returns: the drafts plus stable warning codes for the stage to report. */
export interface ChunkResult {
  chunks: ChunkDraft[];
  warnings: string[];
  /** The document is one image whose caption the images stage turns into its single chunk; no text chunk is expected. */
  captionOnly?: boolean;
  /** RAG_SECTION_OUTLINES: set only when an outline cut the Markdown. */
  sectionOutline?: SectionOutlineReport;
}

export interface IngestIdentity {
  tenantKey: string;
  filename: string;
  fileSha256: string;
  docType: DocType;
  docTypeOrigin: DocTypeOrigin;
  profile: ProcessingProfile;
  bytes: Uint8Array | null;
}

export interface IngestDocumentRef {
  id: string;
  version: number;
  /** The identity's lineage: the middle part of every object key of this version. */
  lineageId: string;
  /** documents.original_path of a resumed run: the object key of the stored original. */
  originalPath?: string | null;
  resumed: boolean;
}

/** What rebuilding the stage inputs of a resumed run can answer: done, not possible (the run stays processing), or failed with a reason. */
export type RehydrateResult = boolean | { failed: string };

/** Working data of one run. Not persisted; plan 03-13b moves what a resume needs into the object store. */
export interface IngestWork {
  parseText: string | null;
  /** Docling's own chunks from the parse result; the chunk stage uses them when the profile allows. */
  parseChunks?: ParseResult['chunks'] | null;
  /** The pictures the parser found (a whole image is one picture), for the images stage. */
  pictures?: ParseResult['pictures'] | null;
  /** Set by the chunk stage when the chunker is image_caption: the images stage produces the only chunk. */
  captionOnly?: boolean;
  parserVersion: string | null;
  /** Promoted document columns of this run (the invoice fields); the profile's embedding header template renders from them. */
  templateRow?: Record<string, string | null> | null;
  chunks: ChunkDraft[];
  chunksWritten: number;
  /** The document's dominant language as the enrich stage wrote it; absent on a run resumed after enrich. */
  documentLanguage?: string | null;
  /** RAG_CAPTION_LANGUAGE=document: the caption target language, resolved once per run (null: no target, English prompt). */
  captionTarget?: { language: string | null };
  /** The document's lexical options and version, resolved once by enrich (plan 04.2-19); absent on a run resumed after enrich. */
  lexical?: IngestLexical;
}

export interface StageContext {
  readonly input: IngestInput;
  readonly deps: IngestDeps;
  readonly writer: IngestWriter;
  readonly config: IngestConfig;
  readonly signal: AbortSignal;
  /** Absolute time in deps.now() units by which the request must have returned. */
  readonly deadline: number;
  readonly state: IngestState;
  /** Where the resumable state is kept. Unset: the document row, as every inline run does. A queued job uses the ledger (D-01). */
  readonly store?: StateStore;
  readonly warnings: string[];
  identity: IngestIdentity | null;
  document: IngestDocumentRef | null;
  parserUsed: string | null;
  work: IngestWork;
  /**
   * A queued job's hidden-text report made by the sidecar worker at preflight (D-33); scan_injection uses it instead of calling the
   * sidecar. `report` null: the worker sent a report that failed validation, treated as a checker that could not answer.
   */
  workerHiddenText?: { fileSha256: string; report: HiddenTextReport | null };
}

/** What a stage that continues tells the trace: it ran switched off, took a fallback, or reached a named outcome. */
export interface StageNote {
  disabled?: boolean;
  fallbackReason?: string;
  outcome?: string;
}

export type StageOutcome =
  | ({ kind: 'next' } & StageNote)
  | { kind: 'done'; result: IngestResult }
  | { kind: 'fail'; reason: string }
  | { kind: 'yield'; reason: string };

export interface StageSpec {
  name: StageName;
  minMsNeeded: number;
  run(ctx: StageContext): Promise<StageOutcome>;
}

/** A stage failure with a stable reason that the runner reports instead of `<stage>_failed`. */
export class IngestStageError extends Error {
  readonly stage: StageName;
  readonly reason: string;

  constructor(stage: StageName, reason: string) {
    super(`[Ingest] stage ${stage} failed (${reason})`);
    this.name = 'IngestStageError';
    this.stage = stage;
    this.reason = reason;
  }
}

export function requireIdentity(ctx: StageContext, stage: StageName): IngestIdentity {
  if (!ctx.identity) throw new IngestStageError(stage, 'identity_missing');
  return ctx.identity;
}

export function requireDocument(ctx: StageContext, stage: StageName): IngestDocumentRef {
  if (!ctx.document) throw new IngestStageError(stage, 'document_missing');
  return ctx.document;
}
