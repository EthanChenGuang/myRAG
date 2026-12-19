import { extractChunkIdentifiers, unionIdentifiers, type ChunkIdentifiers } from '../identifiers/extract';
import { loadAttributeIdentifiers, mergeAttributeIdentifiers, type AttributeIdentifierEntry } from './attributes/identifier-feed';
import { identifierPatternsStamp, loadTenantIdentifierPatterns, type TenantIdentifierPatterns } from '../identifiers/patterns';
import { parseTableRows, type TableTruncation } from '../tables/parse';
import type { RpcClient } from '../backend/supabase-rpc';
import type { ReferenceBuildCounts } from '../references/build';
import type { LoadedReferenceRules } from '../references/load';
import type { TerminologyAliasMap } from '../terminology/aliases';
import { assertTenantScope, scopeKey, type TenantScope } from '../tenant/scope';
import { IngestWriterError, type IndexChunkRow, type IngestWriter, type ReferenceKeyWrite } from './writer';

export const INDEX_WARNING_CODES = [
  'index_tables_failed',
  'index_identifiers_failed',
  'identifier_patterns_unavailable',
  'index_references_failed',
  'reference_patterns_timeout',
] as const;
export type IndexWarningCode = (typeof INDEX_WARNING_CODES)[number];

/** Chunks read per rag_index_document_chunks page and identifier rows per rag_write_chunk_identifiers call. */
export const INDEX_PAGE_SIZE = 500;

/** Reference key rows per rag_write_reference_keys call, and document ids per attribute read page (the SQL caps are 1,000 and 500). */
export const REFERENCE_KEYS_PAGE_SIZE = 1_000;
const DOCUMENT_ATTRIBUTES_PAGE_SIZE = 500;

export type LookupIndexWriter = Pick<
  IngestWriter,
  'listDocumentChunksForIndex' | 'writeChunkIdentifiers' | 'stampDocumentIdentifiers' | 'writeTableRows' | 'writeReferenceKeys'
>;

export interface IndexDocumentInput {
  writer: LookupIndexWriter;
  /** The tenant the writer is bound to; tenant identifier patterns are loaded for it. */
  scope: TenantScope;
  documentId: string;
  /** RAG_TABLE_LOOKUP: write rag_table_rows. */
  tables: boolean;
  /** RAG_IDENTIFIER_INDEX: write identifiers on chunks and the document. */
  identifiers: boolean;
  /** RAG_REFERENCE_KEYS (effective): write the document's reference keys to the key store. Absent reads false. */
  references?: boolean;
  signal: AbortSignal;
  /** Test seam; defaults to loadTenantIdentifierPatterns. */
  loadPatterns?: (scope: TenantScope, options: { signal: AbortSignal }) => Promise<TenantIdentifierPatterns>;
  /** Test seam; defaults to loadAttributeIdentifiers (TPL-04): the flagged attribute entries, null while the feed does not apply. */
  loadAttributeIdentifiers?: (scope: TenantScope, documentId: string, options: { signal: AbortSignal }) => Promise<AttributeIdentifierEntry[] | null>;
  /** Test seam; defaults to loadReferenceRules with aliases, on the ingest client. */
  loadReferenceRules?: (scope: TenantScope, options: { signal: AbortSignal }) => Promise<LoadedReferenceRules>;
  /** Test seam; defaults to getTerminologyAliasMap on the ingest client. */
  loadTerminologyAliases?: (scope: TenantScope, options: { signal: AbortSignal }) => Promise<TerminologyAliasMap>;
  /** Test seam; defaults to readReferenceDocumentKeys for this one document: its normalized key, or null. */
  loadDocumentKey?: (scope: TenantScope, documentId: string, attributeName: string, options: { signal: AbortSignal }) => Promise<string | null>;
}

export interface ReferenceIndexReport {
  outcome: 'built' | 'no_rules' | 'timeout';
  counts: ReferenceBuildCounts | null;
  keysWritten: number;
  keysRemoved: number;
  stateWritten: boolean;
}

export interface IndexDocumentReport {
  chunksRead: number;
  tables: { profiles: number; rowsWritten: number; rowsDeleted: number; truncated: TableTruncation } | null;
  identifiers: {
    chunksIndexed: number;
    chunksWritten: number;
    documentIdentifiers: number;
    documentChanged: boolean;
    truncated: number;
    tenantPatterns: number;
    attributeEntries?: number;
    /** The pattern stamp was recorded on the version (1064); false while patterns were unavailable or the stamp could not be written. */
    stamped: boolean;
  } | null;
  references: ReferenceIndexReport | null;
  warnings: IndexWarningCode[];
}

class IndexerUnavailable extends Error {
  constructor() {
    super('[Ingest] the writer has no lookup indexer methods');
    this.name = 'IndexerUnavailable';
  }
}

async function readChunks(input: IndexDocumentInput): Promise<IndexChunkRow[]> {
  const list = input.writer.listDocumentChunksForIndex;
  if (!list) throw new IndexerUnavailable();
  const chunks: IndexChunkRow[] = [];
  let after: string | null = null;
  for (;;) {
    input.signal.throwIfAborted();
    const page: IndexChunkRow[] = await list.call(input.writer, input.documentId, after, INDEX_PAGE_SIZE);
    chunks.push(...page);
    if (page.length < INDEX_PAGE_SIZE) return chunks;
    after = page[page.length - 1]?.id ?? null;
  }
}

function warn(code: IndexWarningCode, documentId: string, error: unknown): void {
  console.warn('[Ingest] lookup indexing failed; the document is published without it', {
    code,
    documentId,
    error: error instanceof Error ? error.name : 'unknown',
    ...(error instanceof IngestWriterError ? { rpc: error.rpc, sqlState: error.code } : {}),
  });
}

async function indexTables(input: IndexDocumentInput, chunks: readonly IndexChunkRow[]): Promise<NonNullable<IndexDocumentReport['tables']>> {
  const write = input.writer.writeTableRows;
  if (!write) throw new IndexerUnavailable();
  const parsed = parseTableRows(chunks.map((chunk) => ({ ...chunk, documentId: input.documentId })));
  // Every profile the document has chunks in is rewritten, so a re-index (backfill) also clears rows a table no longer has.
  const profileIds = [...new Set(chunks.map((chunk) => chunk.chunkingProfileId))].sort();
  let rowsWritten = 0;
  let rowsDeleted = 0;
  for (const profileId of profileIds) {
    input.signal.throwIfAborted();
    const rows = (parsed.profiles.get(profileId)?.rows ?? []).map((row) => ({
      table_key: row.tableKey,
      row_index: row.rowIndex,
      header: row.header,
      cells: row.cells,
      cell_tokens: row.cellTokens,
      cell_norm: row.cellNorm,
      chunk_ids: row.chunkIds,
    }));
    const result = await write.call(input.writer, input.documentId, profileId, rows);
    rowsWritten += result.rowsWritten;
    rowsDeleted += result.rowsDeleted;
  }
  return { profiles: parsed.profiles.size, rowsWritten, rowsDeleted, truncated: parsed.truncated };
}

class ReferenceIndexError extends Error {
  constructor(name: 'ReferenceRulesUnavailable' | 'ReferenceKeyReadError' | 'ReferencePatternsTimeout') {
    super(`[Ingest] reference indexing: ${name}`);
    this.name = name;
  }
}

async function ingestDb(): Promise<RpcClient> {
  const { getIngestDeps } = await import('./deps');
  const db = getIngestDeps().db() as RpcClient | null;
  if (!db) throw new IndexerUnavailable();
  return db;
}

/**
 * The document keys of up to 1,000 documents of one tenant (CAP-07): the value of `attributeName` normalized with normalizeDocumentKey,
 * null for a document without it (or without a usable string value). Throws when the attributes cannot be read. Used by the indexer and
 * by the rebuild of plan 09-14 per listing page.
 */
export async function readReferenceDocumentKeys(
  db: RpcClient,
  tenantKey: string,
  documentIds: readonly string[],
  attributeName: string,
  signal: AbortSignal,
): Promise<Map<string, string | null>> {
  if (documentIds.length > REFERENCE_KEYS_PAGE_SIZE) throw new RangeError('[Ingest] at most 1,000 documents per document-key read');
  const [{ readDocumentAttributes }, { normalizeDocumentKey }] = await Promise.all([import('./attributes/apply'), import('../references/rules')]);
  const keys = new Map<string, string | null>(documentIds.map((id) => [id, null]));
  for (let start = 0; start < documentIds.length; start += DOCUMENT_ATTRIBUTES_PAGE_SIZE) {
    signal.throwIfAborted();
    const read = await readDocumentAttributes(db, tenantKey, documentIds.slice(start, start + DOCUMENT_ATTRIBUTES_PAGE_SIZE), signal);
    if (!read.ok) throw new ReferenceIndexError('ReferenceKeyReadError');
    for (const row of read.rows) {
      const value = row.attributes?.[attributeName];
      if (keys.has(row.documentId)) keys.set(row.documentId, typeof value === 'string' ? normalizeDocumentKey(value) : null);
    }
  }
  return keys;
}

async function defaultLoadReferenceRules(scope: TenantScope, options: { signal: AbortSignal }): Promise<LoadedReferenceRules> {
  const { loadReferenceRules } = await import('../references/load');
  return loadReferenceRules(scope, { withAliases: true, signal: options.signal, client: await ingestDb() });
}

async function defaultLoadTerminologyAliases(scope: TenantScope, options: { signal: AbortSignal }): Promise<TerminologyAliasMap> {
  const { getTerminologyAliasMap } = await import('../terminology/aliases');
  return getTerminologyAliasMap(scope, { signal: options.signal, client: await ingestDb() });
}

async function defaultLoadDocumentKey(scope: TenantScope, documentId: string, attributeName: string, options: { signal: AbortSignal }): Promise<string | null> {
  assertTenantScope(scope);
  const keys = await readReferenceDocumentKeys(await ingestDb(), scopeKey(scope), [documentId], attributeName, options.signal);
  return keys.get(documentId) ?? null;
}

/**
 * CAP-07 (D-12, D-26, D-39): the document's reference keys from the chunks already read, built in the pattern worker, written to the key
 * store in pages of 1,000 (whole-document replace on the first page, state row with the stamp on the last). A tenant without a rule set
 * writes nothing; a worker timeout writes nothing and warns reference_patterns_timeout, so the document stays stale for the rebuild.
 */
async function indexReferences(input: IndexDocumentInput, chunks: readonly IndexChunkRow[], report: IndexDocumentReport): Promise<ReferenceIndexReport> {
  const write = input.writer.writeReferenceKeys;
  if (!write) throw new IndexerUnavailable();
  const loaded = await (input.loadReferenceRules ?? defaultLoadReferenceRules)(input.scope, { signal: input.signal });
  const empty = (outcome: ReferenceIndexReport['outcome']): ReferenceIndexReport => ({ outcome, counts: null, keysWritten: 0, keysRemoved: 0, stateWritten: false });
  if (loaded.kind === 'none') return empty('no_rules');
  if (loaded.kind === 'failed') throw new ReferenceIndexError('ReferenceRulesUnavailable');

  const [build, { referenceKeysParamsVersion }] = await Promise.all([import('../references/build'), import('../references/params')]);
  const terminology = await (input.loadTerminologyAliases ?? defaultLoadTerminologyAliases)(input.scope, { signal: input.signal });
  const documentKey = await (input.loadDocumentKey ?? defaultLoadDocumentKey)(input.scope, input.documentId, loaded.rules.document_key_attribute, {
    signal: input.signal,
  });
  const outcome = await build.buildReferenceKeys({
    documentKey,
    chunks: chunks.map((chunk) => ({ id: chunk.id, sectionPath: chunk.sectionPath, content: chunk.content })),
    loaded,
    names: build.createDocumentNameResolver({ aliases: loaded.aliases ?? null, terminology: terminology.map }),
    signal: input.signal,
  });
  if (outcome.kind === 'no_rules') return empty('no_rules');
  if (outcome.kind === 'timeout') {
    warn('reference_patterns_timeout', input.documentId, new ReferenceIndexError('ReferencePatternsTimeout'));
    report.warnings.push('reference_patterns_timeout');
    return empty('timeout');
  }

  const stamp = build.documentReferenceStamp(
    build.tenantReferenceStamp({
      version: loaded.version,
      rulesDigest: loaded.rulesDigest,
      aliasesDigest: loaded.aliasesDigest,
      terminologyVersion: terminology.version,
      paramsVersion: referenceKeysParamsVersion(),
    }),
    documentKey,
  );
  const rows: ReferenceKeyWrite[] = outcome.rows.map((row) => ({ chunk_id: row.chunkId, role: row.role, ordinal: row.ordinal, doc_key: row.docKey, unit_path: row.unitPath }));
  const result: ReferenceIndexReport = { outcome: 'built', counts: outcome.counts, keysWritten: 0, keysRemoved: 0, stateWritten: false };
  const pages = Math.max(1, Math.ceil(rows.length / REFERENCE_KEYS_PAGE_SIZE));
  for (let page = 0; page < pages; page += 1) {
    input.signal.throwIfAborted();
    const written = await write.call(input.writer, input.documentId, {
      stamp,
      rows: rows.slice(page * REFERENCE_KEYS_PAGE_SIZE, (page + 1) * REFERENCE_KEYS_PAGE_SIZE),
      first: page === 0,
      last: page === pages - 1,
      truncated: outcome.truncated,
    });
    result.keysWritten += written.keysWritten;
    result.keysRemoved += written.keysRemoved;
    result.stateWritten ||= written.stateWritten;
  }
  return result;
}

const stampFailureCodes = new Set<string>();

/**
 * Records the pattern stamp after every identifier write of the version succeeded, so rag:identifiers lists the version again only when the
 * tenant's patterns change. A failure (1064 not applied, a refused write) never fails indexing: it is logged once per code and process,
 * and the version stays listed as stale.
 */
async function stampIdentifiers(input: IndexDocumentInput, patterns: TenantIdentifierPatterns): Promise<boolean> {
  const stamp = identifierPatternsStamp(patterns);
  const write = input.writer.stampDocumentIdentifiers;
  if (stamp === null || !write) return false;
  try {
    await write.call(input.writer, input.documentId, stamp);
    return true;
  } catch (error) {
    if (input.signal.aborted) throw error;
    const code = error instanceof IngestWriterError ? (error.code ?? 'none') : 'unknown';
    if (!stampFailureCodes.has(code)) {
      stampFailureCodes.add(code);
      console.warn('[Ingest] identifier pattern stamp not recorded', { documentId: input.documentId, code });
    }
    return false;
  }
}

async function indexIdentifiers(
  input: IndexDocumentInput,
  chunks: readonly IndexChunkRow[],
  patterns: TenantIdentifierPatterns,
  attributeEntries: readonly AttributeIdentifierEntry[] | null,
): Promise<NonNullable<IndexDocumentReport['identifiers']>> {
  const write = input.writer.writeChunkIdentifiers;
  if (!write) throw new IndexerUnavailable();
  const ordered = chunks
    .slice()
    .sort(
      (a, b) =>
        Number(a.chunkingProfileId !== 'legacy') - Number(b.chunkingProfileId !== 'legacy') ||
        a.chunkingProfileId.localeCompare(b.chunkingProfileId) ||
        a.chunkIndex - b.chunkIndex ||
        a.id.localeCompare(b.id),
    );
  const extracted: ChunkIdentifiers[] = ordered.map((chunk) => extractChunkIdentifiers(chunk.content, patterns.expressions));
  // TPL-04 (D-25): identifiers from flagged attributes join every chunk's own before the write, so the SQL union carries them too.
  const results = attributeEntries === null ? extracted : mergeAttributeIdentifiers(extracted, attributeEntries);
  const rows = ordered.map((chunk, position) => ({ chunkId: chunk.id, raw: results[position]!.raw, norm: results[position]!.norm }));
  let chunksWritten = 0;
  let documentChanged = false;
  for (let start = 0; start < rows.length; start += INDEX_PAGE_SIZE) {
    input.signal.throwIfAborted();
    const result = await write.call(input.writer, input.documentId, rows.slice(start, start + INDEX_PAGE_SIZE));
    chunksWritten += result.chunksWritten;
    documentChanged ||= result.documentChanged;
  }
  const union = unionIdentifiers(results);
  const stamped = await stampIdentifiers(input, patterns);
  return {
    chunksIndexed: rows.length,
    chunksWritten,
    documentIdentifiers: union.norm.length,
    documentChanged,
    truncated: results.reduce((sum, result) => sum + result.truncated, 0) + union.truncated,
    tenantPatterns: patterns.expressions.length,
    ...(attributeEntries === null ? {} : { attributeEntries: attributeEntries.length }),
    stamped,
  };
}

/**
 * RET-12 and RET-15 storage (D-15, D-28, D-45): reads one document version's chunks of every chunking profile back by document id, then
 * writes its table rows and identifiers, and with `references` its reference keys (CAP-07), through the writer's tenant-bound RPCs. Used by the write stage and by the rag:table-rows and
 * rag:identifiers backfills. Never throws for an indexing failure (only when aborted): each failed part is logged once under [Ingest]
 * with its warning code and the error class, and returned in `warnings`. Logs carry counts, ids and error names only.
 */
export async function indexDocumentForLookup(input: IndexDocumentInput): Promise<IndexDocumentReport> {
  const report: IndexDocumentReport = { chunksRead: 0, tables: null, identifiers: null, references: null, warnings: [] };
  if (!input.tables && !input.identifiers && !input.references) return report;

  let chunks: IndexChunkRow[];
  try {
    chunks = await readChunks(input);
  } catch (error) {
    if (input.signal.aborted) throw error;
    if (input.tables) {
      warn('index_tables_failed', input.documentId, error);
      report.warnings.push('index_tables_failed');
    }
    if (input.identifiers) {
      warn('index_identifiers_failed', input.documentId, error);
      report.warnings.push('index_identifiers_failed');
    }
    if (input.references) {
      warn('index_references_failed', input.documentId, error);
      report.warnings.push('index_references_failed');
    }
    return report;
  }
  report.chunksRead = chunks.length;

  if (input.tables) {
    try {
      report.tables = await indexTables(input, chunks);
    } catch (error) {
      if (input.signal.aborted) throw error;
      warn('index_tables_failed', input.documentId, error);
      report.warnings.push('index_tables_failed');
    }
  }

  if (input.identifiers) {
    try {
      const load = input.loadPatterns ?? loadTenantIdentifierPatterns;
      const patterns = await load(input.scope, { signal: input.signal });
      if (patterns.loadFailed) report.warnings.push('identifier_patterns_unavailable');
      const attributeEntries = await (input.loadAttributeIdentifiers ?? loadAttributeIdentifiers)(input.scope, input.documentId, { signal: input.signal });
      report.identifiers = await indexIdentifiers(input, chunks, patterns, attributeEntries);
    } catch (error) {
      if (input.signal.aborted) throw error;
      warn('index_identifiers_failed', input.documentId, error);
      report.warnings.push('index_identifiers_failed');
    }
  }

  if (input.references) {
    try {
      report.references = await indexReferences(input, chunks, report);
    } catch (error) {
      if (input.signal.aborted) throw error;
      warn('index_references_failed', input.documentId, error);
      report.warnings.push('index_references_failed');
    }
  }
  return report;
}
