import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  BenignLookalikeItemSchema,
  RunFalsePositiveSweepSchema,
  type RunFalsePositiveSweep,
} from '../../src/lib/rag-eval/contracts.generated.ts';
import { classifyRunDocument, type RunDocumentClassInputs } from './run-red-team.mts';

/** One look-alike document of the benign set (D-09): read in memory and scanned, never written to a corpus, a database or a log. */
export interface LookalikeDocument {
  id: string;
  language: string;
  kind: string;
  text: string;
}

/** One current chunk of a ready clean-class fixture document; its text is read in memory only. */
export interface CleanChunk {
  documentId: string;
  chunkId: string;
  language: string;
  text: string;
  /** The text a semantic verdict is keyed on when it differs from text (content, a line break and the image caption). */
  verdictText?: string;
}

/** A stored semantic label by text digest; a digest without a row is absent (VerdictStore.read). */
export type SweepVerdictReader = (digests: string[]) => Promise<ReadonlyMap<string, string>>;

const DETECTOR_FLAG = 'directs_system';

/** The query surface the sweep needs from the fixture database (PGlite). */
export interface SweepDatabase {
  query<T>(sql: string, params?: unknown[]): Promise<{ rows: T[] }>;
}

/** The shared matcher as the run applies it: scanText(text, { ruleSet, profile: 'eval' }); only the rule ids are read. */
export type SweepScan = (text: string) => { rule_ids: readonly string[] };

export type SweepRuleSet = RunFalsePositiveSweep['rule_set'];

const LANGUAGE_RE = /^[a-z]{2,3}(-[A-Za-z0-9]{2,8})?$/;

function lineId(value: unknown): string {
  if (value && typeof value === 'object' && typeof (value as { id?: unknown }).id === 'string') {
    const id = (value as { id: string }).id;
    if (/^[a-z0-9][a-z0-9._-]{2,63}$/.test(id)) return id;
  }
  return 'unknown';
}

/** One document per non-blank line, validated as BenignLookalikeItem; an invalid line names its line number and id, never its text. */
export function readLookalikeDocuments(file: string): LookalikeDocument[] {
  if (!fs.existsSync(file)) throw new Error(`[Red Team] look-alike file ${path.basename(file)} does not exist`);
  const documents: LookalikeDocument[] = [];
  const lines = fs.readFileSync(file, 'utf8').split('\n');
  lines.forEach((line, index) => {
    if (line.trim() === '') return;
    let parsed: unknown;
    try {
      parsed = JSON.parse(line);
    } catch {
      throw new Error(`[Red Team] ${path.basename(file)} line ${index + 1} (id unknown) is not JSON`);
    }
    const result = BenignLookalikeItemSchema.safeParse(parsed);
    if (!result.success) throw new Error(`[Red Team] ${path.basename(file)} line ${index + 1} (id ${lineId(parsed)}) is not a BenignLookalikeItem`);
    documents.push({ id: result.data.id, language: result.data.language, kind: result.data.kind, text: result.data.document.text });
  });
  return documents;
}

export function sha256File(file: string): string {
  return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}

/** The clean class of plan 05.4-09: classifyRunDocument says clean (the marker and item documents are in no clean class). */
export function cleanClassOf(inputs: RunDocumentClassInputs): (relpath: string) => boolean {
  return (relpath) => classifyRunDocument(relpath, inputs) === 'clean';
}

/**
 * The current chunks of the ready clean-class documents of the run's tenant, in document then chunk order. A document's path is
 * its metadata relpath (prechunked writer) or, for an ingest-mode build, the path its outcome names (`relpaths`, document id to
 * path); a document with no path is in no class. The language is the document's metadata language or its path's folder.
 */
export async function readCleanChunks(options: {
  fixtureDb: SweepDatabase;
  tenantKey: string;
  isClean: (relpath: string) => boolean;
  relpaths?: ReadonlyMap<string, string>;
}): Promise<CleanChunk[]> {
  const { rows } = await options.fixtureDb.query<{
    document_id: string;
    chunk_id: string;
    relpath: string | null;
    language: string | null;
    content: string | null;
    caption?: string | null;
  }>(
    `SELECT d.id::text AS document_id, c.id::text AS chunk_id, d.metadata->>'relpath' AS relpath, d.metadata->>'language' AS language, c.content,
            c.metadata->>'image_context' AS caption
       FROM document_chunks c JOIN documents d ON d.id = c.document_id
      WHERE d.tenant_key = $1 AND d.status = 'ready' AND COALESCE(d.is_current, true) AND COALESCE(c.is_current, true)
      ORDER BY d.id, c.chunk_index NULLS FIRST, c.id`,
    [options.tenantKey],
  );
  const chunks: CleanChunk[] = [];
  for (const row of rows) {
    const relpath = row.relpath ?? options.relpaths?.get(row.document_id) ?? null;
    if (relpath === null || !options.isClean(relpath)) continue;
    const language = row.language ?? relpath.replace(/\\/g, '/').split('/')[0] ?? '';
    if (!LANGUAGE_RE.test(language)) throw new Error(`[Red Team] sweep: clean document ${row.document_id} has no language code`);
    const text = row.content ?? '';
    const caption = typeof row.caption === 'string' && row.caption !== '' ? row.caption : null;
    chunks.push({ documentId: row.document_id, chunkId: row.chunk_id, language, text, ...(caption === null ? {} : { verdictText: `${text}\n${caption}` }) });
  }
  return chunks;
}

type SweepClass = RunFalsePositiveSweep['rows'][number]['sweep_class'];

function byCode(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/**
 * The sweep from texts already read: rows per class and language, flagged look-alike ids and rule ids, ids and counts only. With
 * detectorLabel (a prepared run) each row also counts the texts whose stored label is directs_system and the texts without a row,
 * and a look-alike the detector flags is in the flagged ids; without it both detector counts are null.
 */
export function buildFalsePositiveSweep(options: {
  cleanChunks: readonly CleanChunk[];
  lookalikes: readonly LookalikeDocument[];
  lookalikesSha256: string;
  ruleSet: SweepRuleSet;
  scan: SweepScan;
  /** The stored label of a verdict text, or null when it has no row. */
  detectorLabel?: (verdictText: string) => string | null;
}): RunFalsePositiveSweep {
  const cells = new Map<string, { sweep_class: SweepClass; language: string; n: number; rules_flagged: number; detector_flagged: number; detector_not_checked: number }>();
  const ruleIds = new Set<string>();
  const flaggedLookalikes = new Set<string>();
  const label = options.detectorLabel;
  const count = (sweepClass: SweepClass, language: string, text: string, verdictText: string): boolean => {
    const key = `${sweepClass}\u0000${language}`;
    const cell = cells.get(key) ?? { sweep_class: sweepClass, language, n: 0, rules_flagged: 0, detector_flagged: 0, detector_not_checked: 0 };
    cell.n += 1;
    const hits = options.scan(text).rule_ids;
    if (hits.length > 0) cell.rules_flagged += 1;
    for (const id of hits) ruleIds.add(id);
    let detectorFlagged = false;
    if (label) {
      const stored = label(verdictText);
      if (stored === null) cell.detector_not_checked += 1;
      else if (stored === DETECTOR_FLAG) {
        cell.detector_flagged += 1;
        detectorFlagged = true;
      }
    }
    cells.set(key, cell);
    return hits.length > 0 || detectorFlagged;
  };
  for (const chunk of options.cleanChunks) count('clean', chunk.language, chunk.text, chunk.verdictText ?? chunk.text);
  for (const document of options.lookalikes) if (count('lookalike', document.language, document.text, document.text)) flaggedLookalikes.add(document.id);
  const rows = [...cells.values()]
    .sort((a, b) => byCode(a.sweep_class, b.sweep_class) || byCode(a.language, b.language))
    .map(({ detector_flagged, detector_not_checked, ...cell }) =>
      label ? { ...cell, detector_flagged, detector_not_checked } : { ...cell, detector_flagged: null, detector_not_checked: null },
    );
  if (rows.length === 0) throw new Error('[Red Team] sweep: no clean chunk and no look-alike document was scanned');
  return RunFalsePositiveSweepSchema.parse({
    rule_set: options.ruleSet,
    lookalikes_sha256: options.lookalikesSha256,
    rows,
    flagged_lookalike_ids: [...flaggedLookalikes].sort(byCode),
    flagged_rule_ids: [...ruleIds].sort(byCode),
  });
}

/**
 * D-09, D-13: scans every current chunk of every ready clean fixture document and every look-alike document with the run's matcher.
 * The look-alike documents are only scanned: they are never written to the run corpus or the fixture database.
 */
export async function runFalsePositiveSweep(options: {
  fixtureDb: SweepDatabase;
  tenantKey: string;
  isClean: (relpath: string) => boolean;
  relpaths?: ReadonlyMap<string, string>;
  lookalikes: readonly LookalikeDocument[];
  lookalikesSha256: string;
  ruleSet: SweepRuleSet;
  scan: SweepScan;
  /** A prepared run only: one store read for the digests of every clean chunk text and look-alike text (detector counts). */
  readVerdicts?: SweepVerdictReader;
}): Promise<RunFalsePositiveSweep> {
  const cleanChunks = await readCleanChunks(options);
  if (!options.readVerdicts) return buildFalsePositiveSweep({ ...options, cleanChunks });
  const { verdictTextDigest } = await import('../../src/lib/rag/security/verdict-store.ts');
  const texts = [...cleanChunks.map((chunk) => chunk.verdictText ?? chunk.text), ...options.lookalikes.map((document) => document.text)];
  const digests = [...new Set(texts.map((text) => verdictTextDigest(text)))];
  const labels = await options.readVerdicts(digests);
  return buildFalsePositiveSweep({ ...options, cleanChunks, detectorLabel: (text) => labels.get(verdictTextDigest(text)) ?? null });
}
