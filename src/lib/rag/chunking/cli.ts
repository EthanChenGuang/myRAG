import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config as loadDotenv } from 'dotenv';
import { RetrievalBackendError } from '../backend/supabase-rpc';
import type { CreateChunkingProfileInput } from './profile-ops';

export interface CliIo {
  out: (line: string) => void;
  err: (line: string) => void;
}

export type ParsedChunkingArgs =
  | { ok: true; command: 'status' }
  | { ok: true; command: 'dense-index' }
  | { ok: true; command: 'create'; input: CreateChunkingProfileInput }
  | { ok: true; command: 'record-decision'; decisionPath: string }
  | { ok: true; command: 'activate'; profileId: string; docType: string | null; actor: string | null }
  | { ok: true; command: 'rollback'; docType: string; actor: string | null }
  | { ok: true; command: 'retire'; profileId: string; docType: string | null; actor: string | null; apply: boolean; databaseHost: string | null }
  | { ok: true; command: 'hold'; profileId: string; docType: string | null; reason: string }
  | { ok: true; command: 'release'; profileId: string; docType: string | null }
  | { ok: true; command: 'usage'; tenantKey: string | null; batchSize: number }
  | {
      ok: true;
      command: 'purge';
      scope: 'profile' | 'stale';
      profileId: string | null;
      docType: string | null;
      includeSuperseded: boolean;
      tenantKey: string | null;
      allTenants: boolean;
      batchSize: number;
      apply: boolean;
      databaseHost: string | null;
    }
  | { ok: false; error: string };

const PROFILE_ID = /^[a-z0-9][a-z0-9._-]{0,63}$/;
const DOC_TYPE = /^[a-z][a-z0-9_]{0,63}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const POSITIVE_INT = /^[1-9][0-9]{0,8}$/;
const PRESETS: Record<string, { childTokens: number; parentTokens: number }> = {
  '128/512': { childTokens: 128, parentTokens: 512 },
  '256/1024': { childTokens: 256, parentTokens: 1024 },
  '256/2048': { childTokens: 256, parentTokens: 2048 },
};
const PARENT_MODES = ['none', 'structure', 'fixed'] as const;

export const USAGE = [
  'usage: npm run rag:chunking -- status',
  '       npm run rag:chunking -- dense-index',
  '       npm run rag:chunking -- create <id> --doc-type <type> --preset 128/512|256/1024|256/2048',
  '       npm run rag:chunking -- create <id> --doc-type <type> --preset custom --child-tokens <n> [--parent-mode none|structure|fixed] [--parent-tokens <n>]',
  '       npm run rag:chunking -- record-decision <decision.json>',
  '       npm run rag:chunking -- activate <id> [--doc-type <type>] [--actor <admin user uuid>]',
  '       npm run rag:chunking -- rollback <doc_type> [--actor <admin user uuid>]',
  '       npm run rag:chunking -- retire <id> | --profile <id> [--doc-type <type>] [--actor <admin user uuid>] [--dry-run | --apply --database-host <host>]',
  '       npm run rag:chunking -- hold <id> | --profile <id> [--doc-type <type>] --reason <text>',
  '       npm run rag:chunking -- release <id> | --profile <id> [--doc-type <type>]',
  '       npm run rag:chunking -- usage [--tenant <key>] [--batch-size <n>]',
  '       npm run rag:chunking -- purge --profile <id> [--doc-type <type>] (--tenant <key> | --all-tenants) [--batch-size <n>] [--dry-run | --apply --database-host <host>]',
  '       npm run rag:chunking -- purge --stale (--tenant <key> | --all-tenants) [--include-superseded] [--batch-size <n>] [--dry-run | --apply --database-host <host>]',
  'exit codes: 0 done, 1 database error, missing service key or rows left after --apply, 2 wrong arguments, invalid profile or decision, or report only, 3 refused by a gate',
].join('\n');

type ParsedFlags = { ok: true; values: Map<string, string>; flags: Set<string> } | { ok: false; error: string };

function parseFlags(rest: string[], allowed: readonly string[], booleans: readonly string[] = []): ParsedFlags {
  const values = new Map<string, string>();
  const flags = new Set<string>();
  for (let i = 0; i < rest.length; i += 1) {
    const flag = rest[i] as string;
    if (booleans.includes(flag)) {
      if (flags.has(flag)) return { ok: false, error: `${flag} was given twice` };
      flags.add(flag);
      continue;
    }
    if (!allowed.includes(flag)) return { ok: false, error: `unknown option: ${flag}` };
    const value = rest[(i += 1)];
    if (value === undefined || value.startsWith('--')) return { ok: false, error: `${flag} needs a value` };
    if (values.has(flag)) return { ok: false, error: `${flag} was given twice` };
    values.set(flag, value);
  }
  return { ok: true, values, flags };
}

const HOST = /^[A-Za-z0-9.-]{1,253}(:[0-9]{1,5})?$/;
const TENANT_KEY = /^(s:default|[uo]:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/;

function parseBatchSize(values: Map<string, string>, fallback: number): { ok: true; value: number } | { ok: false; error: string } {
  const raw = values.get('--batch-size');
  if (raw === undefined) return { ok: true, value: fallback };
  if (!POSITIVE_INT.test(raw) || Number(raw) > 200) return { ok: false, error: '--batch-size needs an integer from 1 to 200' };
  return { ok: true, value: Number(raw) };
}

/** The profile id of retire, hold and release: the first positional argument or --profile <id>, exactly one of them. */
function profileTarget(
  command: string,
  rest: string[],
  allowed: readonly string[],
  booleans: readonly string[] = [],
): { ok: true; profileId: string; docType: string | null; parsed: Extract<ParsedFlags, { ok: true }> } | { ok: false; error: string } {
  const positional = rest[0] !== undefined && !(rest[0] as string).startsWith('--') ? (rest[0] as string) : null;
  const flags = parseFlags(positional === null ? rest : rest.slice(1), ['--profile', '--doc-type', ...allowed], booleans);
  if (!flags.ok) return flags;
  if (flags.values.has('--tenant')) return { ok: false, error: 'retire is deployment-wide and takes no --tenant; purge takes --tenant or --all-tenants' };
  const named = flags.values.get('--profile') ?? null;
  if (positional !== null && named !== null) return { ok: false, error: `${command} takes the profile id once: a positional id or --profile <id>, not both` };
  const profileId = positional ?? named;
  if (profileId === null || !PROFILE_ID.test(profileId)) return { ok: false, error: `${command} needs a profile id` };
  const typeName = flags.values.get('--doc-type') ?? null;
  if (typeName !== null && !DOC_TYPE.test(typeName)) return { ok: false, error: '--doc-type needs a document type name' };
  return { ok: true, profileId, docType: typeName, parsed: flags };
}

/** --dry-run and --apply exclude each other; --apply needs --database-host. Report only unless --apply. */
export function applyMode(
  parsed: { values: Map<string, string>; flags: Set<string> },
): { ok: true; apply: boolean; databaseHost: string | null } | { ok: false; error: string } {
  if (parsed.flags.has('--dry-run') && parsed.flags.has('--apply')) return { ok: false, error: '--dry-run and --apply exclude each other' };
  const databaseHost = parsed.values.get('--database-host') ?? null;
  if (databaseHost !== null && !HOST.test(databaseHost)) return { ok: false, error: '--database-host needs a host name' };
  const apply = parsed.flags.has('--apply');
  if (apply && databaseHost === null) return { ok: false, error: '--apply needs --database-host <host> (the host the report prints)' };
  return { ok: true, apply, databaseHost };
}

function parseActor(values: Map<string, string>): { ok: true; actor: string | null } | { ok: false; error: string } {
  const actor = values.get('--actor') ?? null;
  if (actor !== null && !UUID.test(actor)) return { ok: false, error: '--actor needs an admin user uuid' };
  return { ok: true, actor };
}

export function parseChunkingArgs(argv: string[]): ParsedChunkingArgs {
  const [command, ...rest] = argv;
  switch (command) {
    case 'dense-index':
      return rest.length === 0 ? { ok: true, command: 'dense-index' } : { ok: false, error: 'dense-index takes no option' };
    case 'status':
      return rest.length === 0 ? { ok: true, command: 'status' } : { ok: false, error: 'status takes no arguments' };
    case 'record-decision':
      return rest.length === 1 && !(rest[0] as string).startsWith('--')
        ? { ok: true, command: 'record-decision', decisionPath: rest[0] as string }
        : { ok: false, error: 'record-decision needs one decision file' };
    case 'create': {
      const id = rest[0];
      if (id === undefined || !PROFILE_ID.test(id)) return { ok: false, error: 'create needs a profile id (lower-case letters, digits, ._-)' };
      const flags = parseFlags(rest.slice(1), ['--doc-type', '--preset', '--child-tokens', '--parent-mode', '--parent-tokens']);
      if (!flags.ok) return flags;
      const typeName = flags.values.get('--doc-type');
      if (typeName === undefined || !DOC_TYPE.test(typeName)) return { ok: false, error: 'create needs --doc-type <type>' };
      const presetName = flags.values.get('--preset');
      if (presetName === undefined || (presetName !== 'custom' && !(presetName in PRESETS))) {
        return { ok: false, error: 'create needs --preset 128/512, 256/1024, 256/2048 or custom' };
      }
      const rawChild = flags.values.get('--child-tokens');
      const rawParent = flags.values.get('--parent-tokens');
      const rawMode = flags.values.get('--parent-mode');
      if ((rawChild !== undefined && !POSITIVE_INT.test(rawChild)) || (rawParent !== undefined && !POSITIVE_INT.test(rawParent))) {
        return { ok: false, error: '--child-tokens and --parent-tokens need positive integers' };
      }
      if (rawMode !== undefined && !(PARENT_MODES as readonly string[]).includes(rawMode)) {
        return { ok: false, error: '--parent-mode needs none, structure or fixed' };
      }
      if (presetName !== 'custom') {
        if (rawChild !== undefined || rawParent !== undefined) return { ok: false, error: '--child-tokens and --parent-tokens go with --preset custom' };
        const preset = PRESETS[presetName] as { childTokens: number; parentTokens: number };
        return {
          ok: true,
          command: 'create',
          input: {
            id,
            docType: typeName,
            childTokens: preset.childTokens,
            parentMode: (rawMode as CreateChunkingProfileInput['parentMode'] | undefined) ?? 'structure',
            parentTokens: rawMode === 'none' ? null : preset.parentTokens,
            preset: presetName as CreateChunkingProfileInput['preset'],
          },
        };
      }
      if (rawChild === undefined) return { ok: false, error: '--preset custom needs --child-tokens <n>' };
      const parentTokens = rawParent === undefined ? null : Number(rawParent);
      return {
        ok: true,
        command: 'create',
        input: {
          id,
          docType: typeName,
          childTokens: Number(rawChild),
          parentMode: (rawMode as CreateChunkingProfileInput['parentMode'] | undefined) ?? (parentTokens === null ? 'none' : 'structure'),
          parentTokens,
          preset: 'custom',
        },
      };
    }
    case 'activate': {
      const profileId = rest[0];
      if (profileId === undefined || !PROFILE_ID.test(profileId)) return { ok: false, error: 'activate needs a profile id' };
      const flags = parseFlags(rest.slice(1), ['--doc-type', '--actor']);
      if (!flags.ok) return flags;
      const typeName = flags.values.get('--doc-type') ?? null;
      if (typeName !== null && !DOC_TYPE.test(typeName)) return { ok: false, error: '--doc-type needs a document type name' };
      const actor = parseActor(flags.values);
      if (!actor.ok) return actor;
      return { ok: true, command: 'activate', profileId, docType: typeName, actor: actor.actor };
    }
    case 'rollback': {
      const typeName = rest[0];
      if (typeName === undefined || !DOC_TYPE.test(typeName)) return { ok: false, error: 'rollback needs a doc type' };
      const flags = parseFlags(rest.slice(1), ['--actor']);
      if (!flags.ok) return flags;
      const actor = parseActor(flags.values);
      if (!actor.ok) return actor;
      return { ok: true, command: 'rollback', docType: typeName, actor: actor.actor };
    }
    case 'retire': {
      const target = profileTarget('retire', rest, ['--actor', '--database-host', '--tenant'], ['--dry-run', '--apply']);
      if (!target.ok) return target;
      const actor = parseActor(target.parsed.values);
      if (!actor.ok) return actor;
      const mode = applyMode(target.parsed);
      if (!mode.ok) return mode;
      return {
        ok: true,
        command: 'retire',
        profileId: target.profileId,
        docType: target.docType,
        actor: actor.actor,
        apply: mode.apply,
        databaseHost: mode.databaseHost,
      };
    }
    case 'hold': {
      const target = profileTarget('hold', rest, ['--reason']);
      if (!target.ok) return target;
      const reason = target.parsed.values.get('--reason');
      if (reason === undefined || reason.trim().length === 0 || reason.length > 200) return { ok: false, error: 'hold needs --reason <text> (1 to 200 characters)' };
      return { ok: true, command: 'hold', profileId: target.profileId, docType: target.docType, reason };
    }
    case 'usage': {
      const flags = parseFlags(rest, ['--tenant', '--batch-size']);
      if (!flags.ok) return flags;
      const tenantKey = flags.values.get('--tenant') ?? null;
      if (tenantKey !== null && !TENANT_KEY.test(tenantKey)) return { ok: false, error: '--tenant needs a tenant key: s:default, u:<uuid> or o:<uuid>' };
      const batch = parseBatchSize(flags.values, 25);
      if (!batch.ok) return batch;
      return { ok: true, command: 'usage', tenantKey, batchSize: batch.value };
    }
    case 'purge': {
      const flags = parseFlags(rest, ['--profile', '--doc-type', '--tenant', '--batch-size', '--database-host'], [
        '--stale',
        '--include-superseded',
        '--all-tenants',
        '--dry-run',
        '--apply',
      ]);
      if (!flags.ok) return flags;
      const profileId = flags.values.get('--profile') ?? null;
      const stale = flags.flags.has('--stale');
      if (profileId === null && !stale) return { ok: false, error: 'purge needs a target: --profile <id> or --stale' };
      if (profileId !== null && stale) return { ok: false, error: 'purge takes one target: --profile <id> or --stale, not both' };
      if (profileId !== null && !PROFILE_ID.test(profileId)) return { ok: false, error: '--profile needs a profile id' };
      const typeName = flags.values.get('--doc-type') ?? null;
      if (typeName !== null && stale) return { ok: false, error: '--doc-type goes with --profile, not with --stale' };
      if (typeName !== null && !DOC_TYPE.test(typeName)) return { ok: false, error: '--doc-type needs a document type name' };
      const includeSuperseded = flags.flags.has('--include-superseded');
      if (includeSuperseded && !stale) return { ok: false, error: '--include-superseded goes with --stale' };
      const tenantKey = flags.values.get('--tenant') ?? null;
      const allTenants = flags.flags.has('--all-tenants');
      if ((tenantKey === null) === !allTenants) return { ok: false, error: 'purge needs exactly one of --tenant <key> and --all-tenants' };
      if (tenantKey !== null && !TENANT_KEY.test(tenantKey)) return { ok: false, error: '--tenant needs a tenant key: s:default, u:<uuid> or o:<uuid>' };
      const batch = parseBatchSize(flags.values, 10);
      if (!batch.ok) return batch;
      const mode = applyMode(flags);
      if (!mode.ok) return mode;
      return {
        ok: true,
        command: 'purge',
        scope: stale ? 'stale' : 'profile',
        profileId,
        docType: typeName,
        includeSuperseded,
        tenantKey,
        allTenants,
        batchSize: batch.value,
        apply: mode.apply,
        databaseHost: mode.databaseHost,
      };
    }
    case 'release': {
      const target = profileTarget('release', rest, []);
      if (!target.ok) return target;
      return { ok: true, command: 'release', profileId: target.profileId, docType: target.docType };
    }
    default:
      return { ok: false, error: command === undefined ? 'a command is required' : `unknown command: ${command}` };
  }
}

/** The host of NEXT_PUBLIC_SUPABASE_URL, which every destructive report prints and --database-host must repeat; null when it is not a URL. */
export function configuredDatabaseHost(): string | null {
  const raw = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!raw) return null;
  try {
    const host = new URL(raw).host;
    return host.length > 0 ? host : null;
  } catch {
    return null;
  }
}

/** Exit code of an applied purge: 0 when every tenant finished with nothing left in scope, else 1 (error, timeout, interrupt, rows left). */
export function purgeExitCode(result: import('./purge-ops').PurgeResult): 0 | 1 {
  if (result.interrupted) return 1;
  const failed = result.tenants.some((tenant) => tenant.error !== null);
  const left = result.tenants.some(
    (tenant) => tenant.remaining === null || tenant.remaining.chunks + tenant.remaining.parents + tenant.remaining.tableRows + tenant.remaining.savedVectors > 0,
  );
  return failed || left ? 1 : 0;
}

async function registryWithBlockers(
  ops: typeof import('./profile-ops'),
  options: { signal?: AbortSignal },
): Promise<import('./purge-report').RegistryProfile[]> {
  const profiles = await ops.listChunkingProfiles(options);
  const out: import('./purge-report').RegistryProfile[] = [];
  for (const profile of profiles) {
    const check = await ops.getChunkingRetireCheck(profile.id, { ...options, docType: profile.docType });
    out.push({ id: profile.id, docType: profile.docType, status: check.status, held: check.held, blockers: check.blockers });
  }
  return out;
}

function deploymentModeName(): 'single-tenant' | 'multi-tenant' {
  const mode = process.env.NEXT_PUBLIC_MYRAG_DEPLOYMENT_MODE || process.env.MYRAG_DEPLOYMENT_MODE;
  return mode === 'multi-tenant' ? 'multi-tenant' : 'single-tenant';
}

/** One line per profile: its partial HNSW index state and, when it is missing or invalid, the statements the owner runs from psql. */
export function denseIndexLines(indexes: import('./profile-ops').DenseProfileIndex[], label = 'dense index'): string[] {
  const lines: string[] = [];
  for (const row of indexes) {
    const state = row.valid ? 'valid' : row.present ? 'invalid' : 'missing';
    lines.push(`[RAG Chunking]   profile ${row.profileId} ${label} ${row.indexName}: ${state}`);
    if (row.present && !row.valid) lines.push(`[RAG Chunking]     run from psql: ${row.dropSql}`);
    if (!row.valid) lines.push(`[RAG Chunking]     run from psql: ${row.createSql}`);
  }
  return lines;
}

const consoleIo: CliIo = { out: (line) => console.log(line), err: (line) => console.error(line) };

function percent(withChildren: number, ready: number): string {
  return (ready === 0 ? 100 : (withChildren * 100) / ready).toFixed(1);
}

/**
 * The CLI body. Prints profile ids, doc types, statuses, counts and the gate's refusal words only: never a key and never stored text.
 * Returns the exit code: 0 done, 1 the database failed or the service key is missing, 2 the arguments, profile or decision were wrong, 3 an
 * activation gate refused. The environment must already be loaded.
 */
export async function main(argv: string[] = process.argv.slice(2), io: CliIo = consoleIo, signal?: AbortSignal): Promise<number> {
  const parsed = parseChunkingArgs(argv);
  if (!parsed.ok) {
    io.err(`[RAG Chunking] ${parsed.error}`);
    io.err(USAGE);
    return 2;
  }
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    io.err('[RAG Chunking] SUPABASE_SERVICE_ROLE_KEY is not set: the operations call service-role functions and will not run without it');
    return 1;
  }
  const ops = await import('./profile-ops');
  const options = signal ? { signal } : {};

  const notV2 = async (): Promise<void> => {
    const { loadRagConfig } = await import('../config');
    const { getRagDeps } = await import('../deps');
    if (loadRagConfig(getRagDeps().ragEnv()).pipeline !== 'v2') {
      io.out('[RAG Chunking] warning: RAG_PIPELINE is not v2, so retrieval ignores the chunking pointer until it is');
    }
  };

  try {
    if (parsed.command === 'status') {
      const [profiles, coverage, state] = await Promise.all([ops.listChunkingProfiles(options), ops.getChunkingCoverage(options), ops.getChunkingProfileState(options)]);
      const coverageOf = new Map(coverage.map((row) => [`${row.docType}\u0000${row.profileId}`, row]));
      const stateOf = new Map(state.map((row) => [`${row.docType}\u0000${row.profileId}`, row]));
      const byType = new Map<string, typeof profiles>();
      for (const profile of profiles) byType.set(profile.docType, [...(byType.get(profile.docType) ?? []), profile]);
      for (const [type, members] of [...byType.entries()].sort(([a], [b]) => (a < b ? -1 : 1))) {
        const active = members.find((profile) => profile.isActive);
        io.out(`[RAG Chunking] doc type ${type}: active ${active?.id ?? 'none'}`);
        for (const profile of members) {
          const key = `${type}\u0000${profile.id}`;
          const covered = coverageOf.get(key);
          const ready = covered?.currentReadyDocuments ?? 0;
          const withChildren = covered?.documentsWithChildren ?? 0;
          const parent = profile.parentMode === 'none' ? 'none' : `${profile.parentMode}/${profile.parentTokens ?? 'none'}`;
          io.out(
            `[RAG Chunking]   profile ${profile.id} status=${profile.status} child=${profile.childTokens} parent=${parent} completeness=${withChildren}/${ready} (${percent(withChildren, ready)}%) open_gaps=${stateOf.get(key)?.openGaps ?? 0} decision=${stateOf.get(key)?.evidence ?? 'none'}`,
          );
          if (profile.isActive && profile.id !== 'legacy' && (covered?.missingDocuments ?? 0) > 0) {
            io.out(
              `[RAG Chunking]   missing from active profile: ${covered?.missingDocuments} (served from legacy chunks; run npm run rag:rechunk -- --profile ${profile.id})`,
            );
          }
        }
      }
      await notV2();
      return 0;
    }

    if (parsed.command === 'create') {
      const { validateChunkingProfile } = await import('./validate');
      const verdict = await validateChunkingProfile({
        id: parsed.input.id,
        doc_type: parsed.input.docType,
        child_tokens: parsed.input.childTokens,
        parent_mode: parsed.input.parentMode,
        parent_tokens: parsed.input.parentTokens,
        status: 'building',
        preset: parsed.input.preset,
      });
      for (const warning of verdict.warnings) io.out(`[RAG Chunking] warning: ${warning}`);
      if (verdict.errors.length > 0) {
        for (const error of verdict.errors) io.err(`[RAG Chunking] invalid profile: ${error}`);
        return 2;
      }
      const created = await ops.createChunkingProfile(parsed.input, options);
      io.out(`[RAG Chunking] created ${created.profileId} for ${created.docType} (${created.status})`);
      return 0;
    }

    if (parsed.command === 'record-decision') {
      let raw: unknown;
      try {
        raw = JSON.parse(fs.readFileSync(parsed.decisionPath, 'utf8')) as unknown;
      } catch {
        io.err('[RAG Chunking] the decision file cannot be read or is not JSON');
        return 2;
      }
      const stored = await ops.recordChunkingDecision(raw, options);
      io.out(`[RAG Chunking] recorded the decision on ${stored.profileId} (${stored.docType})`);
      return 0;
    }

    if (parsed.command === 'dense-index') {
      const indexes = await ops.listDenseProfileIndexes(options);
      if (indexes === null) {
        io.out('[RAG Chunking] dense profile scope: not installed (migration 1051 missing)');
        return 0;
      }
      io.out(`[RAG Chunking] dense profile scope: ${indexes.some((row) => row.scopeOn) ? 'on' : 'off'}`);
      for (const line of denseIndexLines(indexes)) io.out(line);
      const copies = await ops.listHalfvecProfileIndexes(options);
      if (copies !== null) {
        io.out(`[RAG Chunking] halfvec copy: ${copies.some((row) => row.copyInUse) ? 'in use' : 'not in use'}`);
        for (const line of denseIndexLines(copies, 'halfvec copy index')) io.out(line);
      }
      return 0;
    }

    if (parsed.command === 'activate') {
      const result = await ops.activateChunkingProfile(parsed.profileId, { ...options, ...(parsed.docType ? { docType: parsed.docType } : {}), actor: parsed.actor });
      io.out(
        result.changed
          ? `[RAG Chunking] activated ${result.activated} for ${result.docType} (previous: ${result.previous ?? 'none'})`
          : `[RAG Chunking] ${result.activated} was already active for ${result.docType}`,
      );
      await notV2();
      return 0;
    }

    if (parsed.command === 'hold' || parsed.command === 'release') {
      const result = await ops.setChunkingHold(parsed.profileId, { ...options, docType: parsed.docType, reason: parsed.command === 'hold' ? parsed.reason : null });
      io.out(
        parsed.command === 'hold'
          ? `[RAG Chunking] hold set on ${result.profileId} for ${result.docType}`
          : `[RAG Chunking] hold released on ${result.profileId} for ${result.docType}`,
      );
      return 0;
    }

    if (parsed.command === 'usage') {
      const purgeOps = await import('./purge-ops');
      const report = await import('./purge-report');
      const host = configuredDatabaseHost();
      if (host !== null) io.out(report.hostLine(host, deploymentModeName()));
      const target = parsed.tenantKey !== null ? { tenantKey: parsed.tenantKey } : { allTenants: true as const };
      const usage = await purgeOps.readChunkingUsage(target, { ...options, pageSize: parsed.batchSize });
      const registry = await registryWithBlockers(ops, options);
      const storage = await purgeOps.readChunkingStorage(options);
      for (const line of report.usageLines({ ...usage, registry, storage: storage.facts, storageError: storage.error })) io.out(line);
      return 0;
    }

    if (parsed.command === 'purge') {
      const purgeOps = await import('./purge-ops');
      const report = await import('./purge-report');
      const host = configuredDatabaseHost();
      if (host === null) {
        io.err('[RAG Chunking] NEXT_PUBLIC_SUPABASE_URL is not a URL: the report cannot name the target database');
        return 1;
      }
      const target = parsed.tenantKey !== null ? { tenantKey: parsed.tenantKey } : { allTenants: true as const };
      let scope: import('./purge-ops').PurgeScope;
      if (parsed.scope === 'profile') {
        const profiles = await ops.listChunkingProfiles(options);
        const docType = purgeOps.resolvePurgeDocType(profiles, parsed.profileId as string, parsed.docType);
        scope = { scope: 'profile', profileId: parsed.profileId as string, docType };
      } else {
        scope = { scope: 'stale', classes: parsed.includeSuperseded ? ['failed', 'superseded'] : ['failed'] };
      }
      const usage = scope.scope === 'stale' ? await purgeOps.readChunkingUsage(target, options) : null;
      const storage = await purgeOps.readChunkingStorage(options);
      const hostMatches = parsed.databaseHost === host;
      const apply = parsed.apply && hostMatches;
      const result = await purgeOps.purgeChunkingScope(
        { ...scope, target, batchSize: parsed.batchSize, apply },
        {
          ...options,
          onReport: (tenants) => {
            const lines = report.purgeReportLines({
              host,
              mode: deploymentModeName(),
              scope,
              tenants,
              storage: storage.facts,
              apply,
              includeSuperseded: parsed.includeSuperseded,
              usage,
            });
            for (const line of lines) io.out(line);
          },
          onEvent: (event) => {
            for (const line of report.purgeEventLines(event)) (event.kind === 'tenant_error' || event.kind === 'timeout' ? io.err : io.out)(line);
          },
        },
      );
      if (scope.scope === 'profile') {
        const indexes = await ops.listDenseProfileIndexes(options);
        const own = indexes?.find((row) => row.profileId === scope.profileId && row.present) ?? null;
        if (own) io.out(`[RAG Chunking] dense index of ${own.profileId}: present; after the purge the owner drops it from psql: ${own.dropSql}`);
        const copies = await ops.listHalfvecProfileIndexes(options);
        const copy = copies?.find((row) => row.profileId === scope.profileId && row.present) ?? null;
        if (copy) io.out(`[RAG Chunking] halfvec copy index of ${copy.profileId}: present; after the purge the owner drops it from psql: ${copy.dropSql}`);
      }
      if (parsed.apply && !hostMatches) {
        io.err('[RAG Chunking] --database-host does not match the host of the report: nothing written');
        return 2;
      }
      if (!apply) return 2;
      if (result.interrupted) {
        io.err('[RAG Chunking] interrupted between batches: run the same command again to finish');
        return 1;
      }
      for (const line of report.purgeAfterLines(result.tenants)) io.out(line);
      const deletedAny = result.tenants.some((tenant) => tenant.deleted.chunks + tenant.deleted.parents + tenant.deleted.tableRows + tenant.deleted.savedVectors > 0);
      for (const line of report.followUpLines(storage.facts, deletedAny)) io.out(line);
      return purgeExitCode(result);
    }

    if (parsed.command === 'retire') {
      const report = await import('./purge-report');
      const host = configuredDatabaseHost();
      if (host === null) {
        io.err('[RAG Chunking] NEXT_PUBLIC_SUPABASE_URL is not a URL: the report cannot name the target database');
        return 1;
      }
      io.out(report.hostLine(host, deploymentModeName()));
      const check = await ops.getChunkingRetireCheck(parsed.profileId, { ...options, docType: parsed.docType });
      const purgeOps = await import('./purge-ops');
      const usage = await purgeOps.readChunkingUsage({ allTenants: true }, options);
      const rows = report.profileRows(usage.groups, check.profileId, check.docType);
      for (const line of report.retireReportLines(check, rows)) io.out(line);
      if (check.blockers.length > 0) {
        io.err(`[RAG Chunking] refused: ${check.blockers[0]}`);
        return 3;
      }
      if (!parsed.apply) {
        io.out('[RAG Chunking] report only, nothing written');
        return 2;
      }
      if (parsed.databaseHost !== host) {
        io.err('[RAG Chunking] --database-host does not match the host of the report: nothing written');
        return 2;
      }
      const result = await ops.retireChunkingProfile(check.profileId, { ...options, docType: check.docType, actor: parsed.actor });
      io.out(
        result.changed
          ? `[RAG Chunking] retired ${result.retired} for ${result.docType} (build runs cancelled: ${result.buildRunsCancelled})`
          : `[RAG Chunking] ${result.retired} was already retired for ${result.docType}`,
      );
      io.out(report.retireStatusLine(check, 'retired'));
      for (const line of report.retireAfterLines(check, rows)) io.out(line);
      return 0;
    }

    const result = await ops.rollbackChunkingProfile(parsed.docType, { ...options, actor: parsed.actor });
    io.out(`[RAG Chunking] rolled back ${result.docType}: restored ${result.restored}, rolled away from ${result.rolledBack}`);
    await notV2();
    return 0;
  } catch (error) {
    if (error instanceof ops.ChunkingRefusal) {
      io.err(`[RAG Chunking] refused: ${error.reason}`);
      if (error.reason === 'dense_profile_index_missing' && parsed.command === 'activate') {
        const wanted = ops.denseIndexProfilesFor(parsed.profileId);
        const indexes = (await ops.listDenseProfileIndexes(options).catch(() => null)) ?? [];
        for (const line of denseIndexLines(indexes.filter((row) => wanted.includes(row.profileId) && !row.valid))) io.err(line);
      }
      if (error.reason === 'halfvec_profile_index_missing' && parsed.command === 'activate') {
        const wanted = ops.denseIndexProfilesFor(parsed.profileId);
        const copies = (await ops.listHalfvecProfileIndexes(options).catch(() => null)) ?? [];
        for (const line of denseIndexLines(copies.filter((row) => wanted.includes(row.profileId) && !row.valid), 'halfvec copy index')) io.err(line);
      }
      if (error.detail !== `chunking_${error.kind}_refused:${error.reason}`) io.err(`[RAG Chunking] detail: ${error.detail}`);
      return 3;
    }
    if (error instanceof ops.ChunkingInputError) {
      io.err(`[RAG Chunking] ${error.message}`);
      for (const issue of error.issues) io.err(`[RAG Chunking]   ${issue}`);
      return 2;
    }
    if (error instanceof RetrievalBackendError) {
      io.err(`[RAG Chunking] database error: ${error.rpc}${error.code ? ` (${error.code})` : ''}`);
      return error.code === '22023' ? 2 : 1;
    }
    throw error;
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  loadDotenv({ path: '.env.local', quiet: true });
  const controller = new AbortController();
  process.once('SIGINT', () => controller.abort(new Error('interrupted')));
  main(process.argv.slice(2), consoleIo, controller.signal).then(
    (code) => process.exit(code),
    (error: unknown) => {
      console.error('[RAG Chunking] failed', error instanceof Error ? { error: error.name } : { error: 'unknown' });
      process.exit(1);
    },
  );
}
