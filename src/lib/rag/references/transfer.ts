import { createHash } from 'node:crypto';
import { constants as fsConstants } from 'node:fs';
import { readFile, realpath, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { canonicalJson } from '@/lib/rag-eval/trace';
import {
  TenantReferenceFileSchema,
  type ReferenceAlias,
  type ReferenceRuleSet,
  type TenantReferenceFile,
} from '@/lib/rag-eval/contracts.generated';
import type { RunnerIo } from '../ingest/backfill/runners';
import { listAttributeDefinitions } from '../ingest/attributes/schema';
import { scopeKey, type TenantScope } from '../tenant/scope';
import { referenceKeysParams } from './params';
import { normalizeDocumentKey, type ReferenceRuleSetInput } from './rules';
import {
  REFERENCE_ALIAS_BATCH,
  getReferenceRules,
  importReferenceAliases,
  listReferenceAliases,
  ruleSetInputOf,
  saveReferenceRules,
  type ReferenceAdminInput,
  type ReferenceAliasImportCounts,
  type ReferenceFailure,
} from './service';
import { checkReferenceRuleSet } from './validate';

/**
 * The rag:references import and export (CAP-06, D-25, D-30, D-39). A tenant reference file kept outside the repository is validated as a
 * whole (size cap, generated TenantReferenceFile schema, every pattern through checkReferenceRuleSet, every alias and document key through
 * normalizeDocumentKey, the document-key attribute, the projected alias count) before any write; the report always comes first and writes
 * happen only with --apply, through the reference service, which repeats every check. Output carries list names, paths, codes, counts and
 * a tenant-key hash only, never a pattern, an alias, a document key, a template or the raw tenant key.
 */

const LOG = '[RAG References]';

export interface ReferenceFileIssue {
  path: string;
  code: string;
}

export type ReadReferenceFileResult = { ok: true; file: TenantReferenceFile } | { ok: false; issues: ReferenceFileIssue[] };

/** The file could not be opened or read: a usage error (exit 64). */
export class ReferenceFileError extends Error {
  constructor() {
    super('the reference file could not be read');
    this.name = 'ReferenceFileError';
  }
}

function issuePath(parts: ReadonlyArray<PropertyKey>): string {
  return parts.map((part) => String(part)).join('.');
}

/** The size cap of config/rag/reference-keys.json (import_file_max_bytes). */
export function referenceFileMaxBytes(): number {
  return referenceKeysParams().importFileMaxBytes;
}

/** Alias rows whose alias or document key normalizes to nothing, by path. */
function aliasIssues(rows: readonly ReferenceAlias[]): ReferenceFileIssue[] {
  const issues: ReferenceFileIssue[] = [];
  rows.forEach((row, index) => {
    if (normalizeDocumentKey(row.alias) === null) issues.push({ path: `aliases.${index}.alias`, code: 'invalid_alias' });
    if (normalizeDocumentKey(row.document_key) === null) issues.push({ path: `aliases.${index}.document_key`, code: 'invalid_document_key' });
  });
  return issues;
}

/**
 * Reads and checks the whole file with no database: over the cap, not JSON, refused by the contract, a rule set refused by the static
 * rules or the probe in the worker, or an alias or document key that normalizes to nothing is a refused file.
 */
export async function readReferenceFile(filePath: string, options: { signal: AbortSignal }): Promise<ReadReferenceFileResult> {
  const maxBytes = referenceFileMaxBytes();
  let text: string;
  try {
    const info = await stat(filePath);
    if (!info.isFile()) throw new ReferenceFileError();
    if (info.size > maxBytes) return { ok: false, issues: [{ path: '', code: 'file_too_large' }] };
    text = await readFile(filePath, { encoding: 'utf8', signal: options.signal });
  } catch (error) {
    options.signal.throwIfAborted();
    if (error instanceof ReferenceFileError) throw error;
    throw new ReferenceFileError();
  }
  if (Buffer.byteLength(text, 'utf8') > maxBytes) return { ok: false, issues: [{ path: '', code: 'file_too_large' }] };
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, issues: [{ path: '', code: 'invalid_json' }] };
  }
  const parsed = TenantReferenceFileSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, issues: parsed.error.errors.map((issue) => ({ path: issuePath(issue.path), code: issue.code })) };
  const file = parsed.data;
  const issues: ReferenceFileIssue[] = [];
  if (file.rule_set) {
    const checked = await checkReferenceRuleSet(ruleSetInputOf(file.rule_set), { signal: options.signal });
    if (!checked.ok) for (const finding of checked.findings) issues.push({ path: finding.path ? `rule_set.${finding.path}` : 'rule_set', code: finding.code });
  }
  issues.push(...aliasIssues(file.aliases ?? []));
  return issues.length > 0 ? { ok: false, issues } : { ok: true, file };
}

/** First 12 hex characters of the SHA-256 of the tenant key; the raw key is never printed. */
export function tenantKeyHash(tenantKey: string): string {
  return createHash('sha256').update(tenantKey, 'utf8').digest('hex').slice(0, 12);
}

export interface NormalizedAliasRows {
  /** Distinct (alias, document key) pairs after normalization, in file order. */
  rows: ReferenceAlias[];
  aliases: number;
  multiKey: number;
}

/** Normalizes every row (the file was accepted by readReferenceFile), counts a duplicate pair once. */
export function normalizeAliasRows(rows: readonly ReferenceAlias[]): NormalizedAliasRows {
  const seen = new Set<string>();
  const keysByAlias = new Map<string, Set<string>>();
  const out: ReferenceAlias[] = [];
  for (const row of rows) {
    const alias = normalizeDocumentKey(row.alias);
    const documentKey = normalizeDocumentKey(row.document_key);
    if (alias === null || documentKey === null) continue;
    const identity = `${alias}\u0000${documentKey}`;
    if (seen.has(identity)) continue;
    seen.add(identity);
    out.push({ alias, document_key: documentKey });
    const keys = keysByAlias.get(alias) ?? new Set<string>();
    keys.add(documentKey);
    keysByAlias.set(alias, keys);
  }
  let multiKey = 0;
  for (const keys of keysByAlias.values()) if (keys.size >= 2) multiKey += 1;
  return { rows: out, aliases: keysByAlias.size, multiKey };
}

export interface ReferenceRunDeps {
  signal: AbortSignal;
  io: RunnerIo;
}

export interface ReferenceImportInput {
  scope: TenantScope;
  actorUserId: string;
  /** The file, already read and accepted by readReferenceFile. */
  file: TenantReferenceFile;
  apply: boolean;
}

export type RuleSetAction = 'create' | 'replace' | 'unchanged' | 'not in file';

export interface ReferenceImportReport {
  ruleSet: RuleSetAction;
  fileRows: number;
  fileAliases: number;
  fileMultiKey: number;
  aliases: ReferenceAliasImportCounts | null;
}

export interface ReferenceImportOutcome {
  exitCode: 0 | 1 | 2 | 3 | 64;
  status: 'done' | 'failed' | 'report_only' | 'refused' | 'actor_refused';
  report: ReferenceImportReport | null;
  aliasBatchesApplied: number;
}

function adminInput(scope: TenantScope, actorUserId: string, signal: AbortSignal): ReferenceAdminInput {
  return { actorUserId, tenantKey: scopeKey(scope), signal };
}

function failureWord(failure: ReferenceFailure): string {
  return failure.reason === 'limit_reached' && failure.limit ? `limit_reached: ${failure.limit}` : failure.reason;
}

function refuse(io: RunnerIo, issues: ReferenceFileIssue[]): ReferenceImportOutcome {
  for (const issue of issues) io.err(`${LOG}   ${issue.path === '' ? '(file)' : issue.path}: ${issue.code}`);
  io.err(`${LOG} file refused: ${issues.length} issue(s); nothing was written`);
  return { exitCode: 3, status: 'refused', report: null, aliasBatchesApplied: 0 };
}

function failed(io: RunnerIo, failure: ReferenceFailure, report: ReferenceImportReport | null): ReferenceImportOutcome {
  if (failure.reason === 'not_admin') {
    io.err(`${LOG} actor refused: the actor is not an admin of this tenant; nothing was written`);
    return { exitCode: 64, status: 'actor_refused', report, aliasBatchesApplied: 0 };
  }
  io.err(`${LOG} failed: ${failureWord(failure)}; nothing was written`);
  return { exitCode: 1, status: 'failed', report, aliasBatchesApplied: 0 };
}

function countsOf(levels: ReferenceRuleSet): string {
  return `reference patterns ${levels.reference_patterns.length}, unit patterns ${levels.unit_patterns.length}`;
}

function levelCount(ruleSet: ReferenceRuleSet): number {
  return (ruleSet.key_template.match(/\{[^{}]*\}/g) ?? []).length - 1;
}

/**
 * Reads the stored rule set, the tenant's attribute definitions and the alias dry run, refuses or reports and, with apply, writes the rule
 * set (only when it differs) and the aliases in batches of at most 1,000. Exit codes: 0 done, 1 failed, 2 report only, 3 file refused
 * (an unknown attribute or a projected alias count above the cap), 64 actor refused.
 */
export async function runReferenceImport(input: ReferenceImportInput, deps: ReferenceRunDeps): Promise<ReferenceImportOutcome> {
  const { io, signal } = deps;
  const admin = adminInput(input.scope, input.actorUserId, signal);
  const ruleSet = input.file.rule_set ?? null;
  const normalized = normalizeAliasRows(input.file.aliases ?? []);

  let action: RuleSetAction = 'not in file';
  if (ruleSet) {
    const stored = await getReferenceRules(admin);
    if (!stored.ok) return failed(io, stored, null);
    const wanted: ReferenceRuleSetInput = ruleSetInputOf(ruleSet);
    if (!stored.item) action = 'create';
    else action = canonicalJson(stored.item.rules) === canonicalJson(wanted) ? 'unchanged' : 'replace';

    const definitions = await listAttributeDefinitions({ actorUserId: admin.actorUserId, tenantKey: admin.tenantKey, signal });
    if (!definitions.ok) {
      signal.throwIfAborted();
      if (definitions.reason === 'not_admin') return failed(io, { ok: false, reason: 'not_admin' }, null);
      io.err(`${LOG} failed: the attribute definitions could not be read (${definitions.reason}); nothing was written`);
      return { exitCode: 1, status: 'failed', report: null, aliasBatchesApplied: 0 };
    }
    const known = definitions.items.some(
      (item) => item.key === ruleSet.document_key_attribute && (item.type === 'code' || item.type === 'text'),
    );
    if (!known) return refuse(io, [{ path: 'rule_set.document_key_attribute', code: 'unknown_attribute' }]);
  }

  let aliasCounts: ReferenceAliasImportCounts | null = null;
  if (normalized.rows.length > 0) {
    const dry = await importReferenceAliases(admin, normalized.rows, { dryRun: true });
    if (!dry.ok) {
      signal.throwIfAborted();
      return failed(io, dry, null);
    }
    aliasCounts = dry.counts;
    if (aliasCounts.storedAfter > referenceKeysParams().maxAliasesPerTenant) {
      return refuse(io, [{ path: 'aliases', code: 'aliases_over_limit' }]);
    }
  }

  const report: ReferenceImportReport = {
    ruleSet: action,
    fileRows: (input.file.aliases ?? []).length,
    fileAliases: normalized.aliases,
    fileMultiKey: normalized.multiKey,
    aliases: aliasCounts,
  };
  io.out(`${LOG} tenant ${tenantKeyHash(admin.tenantKey)}`);
  io.out(ruleSet ? `${LOG} rule set: ${action} (${countsOf(ruleSet)}, levels ${levelCount(ruleSet)})` : `${LOG} rule set: ${action}`);
  io.out(`${LOG} aliases in file: rows ${report.fileRows}, aliases ${report.fileAliases}, with two or more document keys ${report.fileMultiKey}`);
  if (aliasCounts) {
    io.out(
      `${LOG} aliases: new ${aliasCounts.inserted}, existing ${aliasCounts.existing}, stored before ${aliasCounts.storedBefore}, ` +
        `stored after ${aliasCounts.storedAfter}, ambiguous ${aliasCounts.ambiguous}`,
    );
  }
  if (!input.apply) {
    io.out(`${LOG} report only, nothing written; run again with --apply to write`);
    return { exitCode: 2, status: 'report_only', report, aliasBatchesApplied: 0 };
  }

  if (ruleSet && (action === 'create' || action === 'replace')) {
    signal.throwIfAborted();
    const saved = await saveReferenceRules(admin, ruleSet);
    if (!saved.ok) {
      signal.throwIfAborted();
      return failed(io, saved, report);
    }
    io.out(`${LOG} rule set written: version ${saved.item.version}`);
  }

  let landed = 0;
  if (aliasCounts && aliasCounts.inserted > 0) {
    const total = Math.ceil(normalized.rows.length / REFERENCE_ALIAS_BATCH);
    let storedAfter = aliasCounts.storedBefore;
    for (let index = 0; index < total; index += 1) {
      signal.throwIfAborted();
      const batch = normalized.rows.slice(index * REFERENCE_ALIAS_BATCH, (index + 1) * REFERENCE_ALIAS_BATCH);
      const written = await importReferenceAliases(admin, batch, { dryRun: false });
      if (!written.ok) {
        signal.throwIfAborted();
        if (written.reason === 'not_admin' && landed === 0) {
          io.err(`${LOG} actor refused: the actor is not an admin of this tenant; 0 of ${total} alias batches landed`);
          return { exitCode: 64, status: 'actor_refused', report, aliasBatchesApplied: 0 };
        }
        io.err(`${LOG} failed at alias batch ${index + 1} of ${total}: ${failureWord(written)}; ${landed} of ${total} alias batches landed`);
        io.err(`${LOG} applied writes stay applied; running the same file again completes the import`);
        return { exitCode: 1, status: 'failed', report, aliasBatchesApplied: landed };
      }
      landed += 1;
      storedAfter = index === 0 ? written.counts.storedAfter : storedAfter + written.counts.inserted;
    }
    io.out(`${LOG} aliases written: ${landed} of ${total} batches, stored after ${storedAfter}`);
  }
  io.out(`${LOG} done`);
  return { exitCode: 0, status: 'done', report, aliasBatchesApplied: landed };
}

// --- Export -------------------------------------------------------------------------------------------------------------------------

export interface ReferenceExportInput {
  scope: TenantScope;
  actorUserId: string;
  out: string;
  /** The working directory the output must stay outside of. */
  cwd: string;
}

export interface ReferenceExportOutcome {
  exitCode: 0 | 1 | 64;
  ruleSet: boolean;
  aliases: number;
}

const EXPORT_PAGE = 1_000;

/** True when target is the directory itself or below it. */
function inside(directory: string, target: string): boolean {
  const relative = path.relative(path.resolve(directory), path.resolve(target));
  return relative === '' || (!relative.startsWith('..') && !path.isAbsolute(relative));
}

/** The real path of target: its deepest existing ancestor resolved through symlinks, with the missing tail appended. */
async function realTarget(target: string): Promise<string> {
  let existing = path.resolve(target);
  const tail: string[] = [];
  for (;;) {
    try {
      return path.join(await realpath(existing), ...tail);
    } catch {
      const parent = path.dirname(existing);
      if (parent === existing) return path.resolve(target);
      tail.unshift(path.basename(existing));
      existing = parent;
    }
  }
}

/** Compares both the given and the symlink-resolved paths, so a link cannot carry the output into the working tree. */
async function insideReal(directory: string, target: string): Promise<boolean> {
  if (inside(directory, target)) return true;
  return inside(await realTarget(directory), await realTarget(target));
}

async function exists(target: string): Promise<boolean> {
  try {
    await stat(target);
    return true;
  } catch {
    return false;
  }
}

const compare = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/**
 * Writes the tenant's rule set and every alias in the TenantReferenceFile shape (aliases sorted by alias, then document key) to a new file
 * with mode 0600 outside the working tree. No version, digest, tenant key, actor or timestamp leaves. Nothing stored writes no file; an
 * export the import would refuse (contract or size cap) writes nothing.
 */
export async function runReferenceExport(input: ReferenceExportInput, deps: ReferenceRunDeps): Promise<ReferenceExportOutcome> {
  const { io, signal } = deps;
  if (await insideReal(input.cwd, input.out)) {
    io.err(`${LOG} refused: --out must be outside the working directory`);
    return { exitCode: 64, ruleSet: false, aliases: 0 };
  }
  if (await exists(input.out)) {
    io.err(`${LOG} refused: --out already exists; nothing was written`);
    return { exitCode: 64, ruleSet: false, aliases: 0 };
  }
  const admin = adminInput(input.scope, input.actorUserId, signal);
  const stored = await getReferenceRules(admin);
  if (!stored.ok) {
    signal.throwIfAborted();
    io.err(`${LOG} failed: ${failureWord(stored)}; nothing was written`);
    return { exitCode: stored.reason === 'not_admin' ? 64 : 1, ruleSet: false, aliases: 0 };
  }
  const aliases: ReferenceAlias[] = [];
  let after: { afterAlias: string; afterDocumentKey: string } | null = null;
  do {
    signal.throwIfAborted();
    const page = await listReferenceAliases(admin, { after, limit: EXPORT_PAGE });
    if (!page.ok) {
      signal.throwIfAborted();
      io.err(`${LOG} failed: ${failureWord(page)}; nothing was written`);
      return { exitCode: page.reason === 'not_admin' ? 64 : 1, ruleSet: false, aliases: 0 };
    }
    for (const item of page.items) aliases.push({ alias: item.alias, document_key: item.documentKey });
    after = page.next;
  } while (after !== null);
  aliases.sort((a, b) => compare(a.alias, b.alias) || compare(a.document_key, b.document_key));

  const rules = stored.item?.rules ?? null;
  if (rules === null && aliases.length === 0) {
    io.out(`${LOG} nothing to export: the tenant has no rule set and no alias; no file was written`);
    return { exitCode: 0, ruleSet: false, aliases: 0 };
  }
  const file: Record<string, unknown> = { schema_version: 1 };
  if (rules !== null) file.rule_set = rules;
  if (aliases.length > 0) file.aliases = aliases;
  const checked = TenantReferenceFileSchema.safeParse(file);
  if (!checked.success) {
    io.err(`${LOG} failed: the stored data does not match the reference file contract; nothing was written`);
    return { exitCode: 1, ruleSet: false, aliases: 0 };
  }
  const text = `${JSON.stringify(JSON.parse(canonicalJson(checked.data)), null, 2)}\n`;
  if (Buffer.byteLength(text, 'utf8') > referenceFileMaxBytes()) {
    io.err(`${LOG} failed: export_too_large; nothing was written`);
    return { exitCode: 1, ruleSet: false, aliases: 0 };
  }
  try {
    await writeFile(input.out, text, { encoding: 'utf8', mode: 0o600, flag: fsConstants.O_CREAT | fsConstants.O_EXCL | fsConstants.O_WRONLY, signal });
  } catch {
    signal.throwIfAborted();
    io.err(`${LOG} failed: the output file could not be written`);
    return { exitCode: 1, ruleSet: false, aliases: 0 };
  }
  io.out(`${LOG} tenant ${tenantKeyHash(admin.tenantKey)}`);
  io.out(`${LOG} exported: rule set ${rules === null ? 0 : 1}, aliases ${aliases.length}`);
  return { exitCode: 0, ruleSet: rules !== null, aliases: aliases.length };
}
