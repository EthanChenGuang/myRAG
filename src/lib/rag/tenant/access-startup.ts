import type { RpcClient, RpcResponse } from '../backend/supabase-rpc';
import type { BackendCapabilities } from '../backend/types';
import { loadRagConfig, type RagEnvInput } from '../config';
import { getRagDeps } from '../deps';
import { parseVectorSyncAccessReadiness, VECTOR_SYNC_ACCESS_READINESS_RPC } from '../sync/access-readiness';

export type AccessStartupStatus = 'not_checked' | 'off' | 'ready' | 'not_ready';

/** A-03, D-10: whether the env switch, the database flag and every filtering part agree; codes and object names only. */
export interface AccessStartupVerdict {
  status: AccessStartupStatus;
  flagValue: boolean | null;
  reasons: readonly string[];
  objects: readonly string[];
  checkedAt: number | null;
}

export interface AccessStartupDeps {
  ragEnv: () => RagEnvInput;
  adminClient: () => RpcClient | null;
  /** The capabilities of the selected retrieval backend (D-14). */
  backendCapabilities: () => BackendCapabilities | undefined | Promise<BackendCapabilities | undefined>;
  now: () => number;
  /** Whether a retrieval backend other than pgvector is effective (RAG_PIPELINE=v2 and a non-pgvector backend for chat, embed or voice). */
  externalBackendEffective?: () => boolean;
  /** Per call; a call that takes longer counts as failed, so startup never hangs. */
  timeoutMs?: number;
}

const DEFAULT_TIMEOUT_MS = 5_000;
/** H3: how often a ready process re-reads the shared database flag before letting a scope resolve. */
const FLAG_RECHECK_MS = 30_000;
const NOT_CHECKED: AccessStartupVerdict = Object.freeze({
  status: 'not_checked',
  flagValue: null,
  reasons: Object.freeze([]) as readonly string[],
  objects: Object.freeze([]) as readonly string[],
  checkedAt: null,
});

const loggedKeys = new Set<string>();
let verdict: AccessStartupVerdict = NOT_CHECKED;
let startupRun: Promise<AccessStartupVerdict> | null = null;
let startupDeps: AccessStartupDeps | null = null;
let flagCheckedAt: number | null = null;
let flagRecheck: Promise<boolean> | null = null;
/** 04.3 review (lane C, medium): the not_ready verdict came from a timeout, a failed call or a crash, so it is retried instead of kept. */
let transientFailure = false;
let retrying: Promise<AccessStartupVerdict> | null = null;

function logOnce(key: string, level: 'error' | 'warn', message: string, data?: Record<string, unknown>): void {
  if (loggedKeys.has(key)) return;
  loggedKeys.add(key);
  const log = level === 'error' ? console.error : console.warn;
  if (data) log(`[RAG Access] ${message}`, data);
  else log(`[RAG Access] ${message}`);
}

async function call(admin: RpcClient, fn: string, args: Record<string, unknown>, timeoutMs: number): Promise<RpcResponse> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<RpcResponse>((resolve) => {
    timer = setTimeout(() => {
      controller.abort();
      resolve({ data: null, error: { message: 'timeout', code: 'timeout' } });
    }, timeoutMs);
  });
  try {
    const response = await Promise.race([Promise.resolve(admin.rpc(fn, args).abortSignal(controller.signal)), timeout]);
    if (response.error && (response.error as { code?: unknown }).code === 'timeout') transientFailure = true;
    return response;
  } catch {
    transientFailure = true;
    return { data: null, error: { message: 'call_failed', code: 'call_failed' } };
  } finally {
    clearTimeout(timer);
  }
}

function booleanOf(data: unknown): boolean | null {
  const value = Array.isArray(data) ? data[0] : data;
  if (typeof value === 'boolean') return value;
  if (typeof value === 'object' && value !== null) {
    const fields = Object.values(value as Record<string, unknown>);
    if (fields.length === 1 && typeof fields[0] === 'boolean') return fields[0];
  }
  return null;
}

function codes(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string' && /^[A-Za-z0-9_.:-]{1,200}$/.test(item)) : [];
}

async function effectiveCapabilities(ragEnv: AccessStartupDeps['ragEnv']): Promise<BackendCapabilities | undefined> {
  const { effectiveBackendCapabilities } = await import('../backend/factory');
  return effectiveBackendCapabilities(loadRagConfig(ragEnv()));
}

function resolveDeps(deps?: Partial<AccessStartupDeps>): AccessStartupDeps {
  const base = getRagDeps();
  const ragEnv = deps?.ragEnv ?? base.ragEnv;
  return {
    ragEnv,
    adminClient: deps?.adminClient ?? (() => base.adminClient() as unknown as RpcClient | null),
    backendCapabilities: deps?.backendCapabilities ?? (() => effectiveCapabilities(ragEnv)),
    now: deps?.now ?? base.now,
    ...(deps?.externalBackendEffective ? { externalBackendEffective: deps.externalBackendEffective } : {}),
    ...(deps?.timeoutMs !== undefined ? { timeoutMs: deps.timeoutMs } : {}),
  };
}

async function logDrift(admin: RpcClient, timeoutMs: number): Promise<void> {
  const { data, error } = await call(admin, 'rag_access_groups_drift', {}, timeoutMs);
  if (error || !Array.isArray(data)) {
    logOnce('drift_unchecked', 'warn', 'drift_unchecked');
    return;
  }
  const stores: Record<string, number> = {};
  for (const row of data as Array<Record<string, unknown>>) {
    const count = Number(row?.rows);
    if (typeof row?.store === 'string' && /^[a-z0-9_]{1,63}$/.test(row.store) && Number.isFinite(count) && count > 0) stores[row.store] = count;
  }
  if (Object.keys(stores).length > 0) logOnce('drift', 'warn', 'drift', { stores });
}

function externalBackendFromConfig(deps: AccessStartupDeps): boolean {
  const config = loadRagConfig(deps.ragEnv());
  return config.pipeline === 'v2' && (config.backend.default !== 'pgvector' || config.backend.voice !== 'pgvector');
}

/**
 * IW-2 (0748): an external backend whose sync lost the 0742 access_groups effect serves stale group filters, so it blocks retrieval;
 * with pgvector the only effective backend it is a warning. A missing or failed check on an external backend fails closed; on pgvector it is ignored.
 */
async function checkVectorSyncAccess(admin: RpcClient, deps: AccessStartupDeps, timeoutMs: number, reasons: string[], objects: string[]): Promise<void> {
  const external = (deps.externalBackendEffective ?? (() => externalBackendFromConfig(deps)))();
  const answer = parseVectorSyncAccessReadiness(await call(admin, VECTOR_SYNC_ACCESS_READINESS_RPC, {}, timeoutMs));
  if (answer === null || answer.state === 'unavailable') {
    if (external) reasons.push('vector_sync_readiness_unavailable');
    return;
  }
  if (answer.state === 'ready') return;
  if (external) {
    reasons.push('vector_sync_access_not_ready', ...answer.reasons);
    objects.push(...answer.objects);
    return;
  }
  logOnce(`vector_sync_access_not_ready:${answer.reasons.join(',')}`, 'warn', 'vector_sync_access_not_ready', {
    reasons: answer.reasons,
    objects: answer.objects,
  });
}

/**
 * H3: a process whose switch is off never lowers the shared flag at startup; another process may run with it on, and a false flag turns the
 * 0926 policies off for every client. Only the explicit admin sync (syncAccessEnforcementNow) writes false. The flag is read for the verdict.
 */
async function readFlagSwitchOff(admin: RpcClient, timeoutMs: number): Promise<boolean | null> {
  const read = await call(admin, 'rag_access_enforced', {}, timeoutMs);
  const flagValue = read.error ? null : booleanOf(read.data);
  if (flagValue === true) logOnce('flag_kept_on', 'warn', 'flag_kept_on: the switch is off here, the database flag stays on until an admin sync', { enforced: true });
  return flagValue;
}

async function runChecks(deps: AccessStartupDeps, explicit: boolean): Promise<AccessStartupVerdict> {
  const on = loadRagConfig(deps.ragEnv()).accessGroups === 'on';
  const timeoutMs = deps.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const reasons: string[] = [];
  const objects: string[] = [];
  const finish = (flagValue: boolean | null): AccessStartupVerdict => {
    const status: AccessStartupStatus = !on ? 'off' : reasons.length === 0 ? 'ready' : 'not_ready';
    verdict = Object.freeze({ status, flagValue, reasons: Object.freeze([...reasons]), objects: Object.freeze([...objects]), checkedAt: deps.now() });
    if (status === 'not_ready') logOnce(`not_ready:${reasons.join(',')}`, 'error', 'not_ready: retrieval is blocked', { reasons, objects });
    return verdict;
  };

  const admin = deps.adminClient();
  if (!admin) {
    reasons.push('admin_client_missing');
    if (!on) logOnce('flag_write_failed', 'warn', 'flag_write_failed', { reason: 'admin_client_missing' });
    return finish(null);
  }

  if (!on && !explicit) return finish(await readFlagSwitchOff(admin, timeoutMs));

  const write = await call(admin, 'rag_access_set_enforced', { p_enforced: on }, timeoutMs);
  const written = write.error ? null : booleanOf(write.data);
  const read = write.error ? null : await call(admin, 'rag_access_enforced', {}, timeoutMs);
  const flagValue = read && !read.error ? booleanOf(read.data) : null;
  if (write.error || written === null) reasons.push('flag_write_failed');
  else if (written !== on || flagValue !== on) reasons.push('flag_readback_mismatch');

  if (!on) {
    if (reasons.length > 0) logOnce(reasons[0], 'warn', reasons[0], { enforced: false });
    return finish(flagValue);
  }

  const readiness = await call(admin, 'rag_access_readiness', {}, timeoutMs);
  const row = Array.isArray(readiness.data) ? readiness.data[0] : readiness.data;
  if (readiness.error || typeof row !== 'object' || row === null || typeof (row as { ready?: unknown }).ready !== 'boolean') {
    reasons.push('readiness_unavailable');
  } else if (!(row as { ready: boolean }).ready) {
    reasons.push('readiness_not_ready', ...codes((row as { reasons?: unknown }).reasons));
    objects.push(...codes((row as { objects?: unknown }).objects));
  }

  await checkVectorSyncAccess(admin, deps, timeoutMs, reasons, objects);

  let capabilities: BackendCapabilities | undefined;
  let built = true;
  try {
    capabilities = await deps.backendCapabilities();
  } catch {
    built = false;
  }
  if (!built) reasons.push('backend_build_failed');
  else if (capabilities?.accessFilter !== true) reasons.push('backend_without_access_filter');

  await logDrift(admin, timeoutMs);
  return finish(flagValue);
}

function start(deps: AccessStartupDeps, explicit: boolean): Promise<AccessStartupVerdict> {
  startupDeps = deps;
  flagCheckedAt = null;
  transientFailure = false;
  const run = runChecks(deps, explicit).catch(() => {
    transientFailure = true;
    const on = (() => {
      try {
        return loadRagConfig(deps.ragEnv()).accessGroups === 'on';
      } catch {
        return true;
      }
    })();
    verdict = Object.freeze({
      status: on ? 'not_ready' : 'off',
      flagValue: null,
      reasons: Object.freeze(['startup_failed']),
      objects: Object.freeze([]),
      checkedAt: (() => {
        try {
          return deps.now();
        } catch {
          return Date.now();
        }
      })(),
    }) as AccessStartupVerdict;
    logOnce('startup_failed', on ? 'error' : 'warn', 'startup_failed');
    return verdict;
  });
  startupRun = run;
  return run;
}

export function getAccessStartupVerdict(): AccessStartupVerdict {
  return verdict;
}

/** A-03: writes the database flag to match RAG_DOC_ACCESS_GROUPS and checks every part can filter; runs once per process, never throws. */
export function verifyAccessGroupsStartup(deps?: Partial<AccessStartupDeps>): Promise<AccessStartupVerdict> {
  return startupRun ?? start(resolveDeps(deps), false);
}

/** Reruns the checks now (Config UI sync) and returns the new verdict; the only path that writes the flag false. */
export function syncAccessEnforcementNow(deps?: Partial<AccessStartupDeps>): Promise<AccessStartupVerdict> {
  return start(resolveDeps(deps), true);
}

/**
 * H3: a ready verdict is re-checked against the shared flag at most every FLAG_RECHECK_MS. A flag found off (written by another process or by
 * hand) re-runs the checks, which write it back on; a failed read keeps the verdict (the retrieval calls fail on their own then).
 */
async function flagStillOn(): Promise<boolean> {
  const deps = startupDeps;
  if (deps === null) return true;
  const now = deps.now();
  if (flagCheckedAt === null) flagCheckedAt = verdict.checkedAt ?? now;
  if (now - flagCheckedAt < FLAG_RECHECK_MS) return true;
  if (flagRecheck) return flagRecheck;
  flagRecheck = (async () => {
    try {
      flagCheckedAt = now;
      const admin = deps.adminClient();
      if (!admin) return true;
      const read = await call(admin, 'rag_access_enforced', {}, deps.timeoutMs ?? DEFAULT_TIMEOUT_MS);
      if (read.error || booleanOf(read.data) !== false) return true;
      logOnce('flag_lowered_elsewhere', 'error', 'flag_lowered_elsewhere: the database flag was off while the switch is on; re-running the checks');
      const rerun = await start(deps, false);
      return rerun.status === 'ready';
    } catch {
      return true;
    } finally {
      flagRecheck = null;
    }
  })();
  return flagRecheck;
}

/** D-10: resolveAccessScope waits for the pending or first check; only a ready verdict lets a scope resolve while the switch is on. */
export async function accessReadyForResolve(): Promise<boolean> {
  let result = await verifyAccessGroupsStartup();
  if (result.status === 'not_ready') result = await retryTransient(result);
  if (result.status !== 'ready') return false;
  return flagStillOn();
}

/** A not_ready verdict from a timeout, a failed call or a crash is re-run at most every FLAG_RECHECK_MS; any other not_ready is kept. */
async function retryTransient(current: AccessStartupVerdict): Promise<AccessStartupVerdict> {
  const deps = startupDeps;
  if (!transientFailure || deps === null || current.checkedAt === null) return current;
  if (deps.now() - current.checkedAt < FLAG_RECHECK_MS) return current;
  retrying ??= start(deps, false).finally(() => {
    retrying = null;
  });
  return retrying;
}

export function resetAccessStartupForTests(): void {
  loggedKeys.clear();
  startupRun = null;
  startupDeps = null;
  flagCheckedAt = null;
  flagRecheck = null;
  transientFailure = false;
  retrying = null;
  verdict = NOT_CHECKED;
}
