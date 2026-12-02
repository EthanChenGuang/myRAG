/**
 * Source links (Phase 5.5, D-13, D-16, D-17): which originals a signed-in user may open, and the short-lived signed URL for one of them.
 * The tenant comes from the document row and is verified for the caller; nothing about tenant, organization or access groups is taken from
 * the request. Log lines carry reason kinds and counts only (D-24).
 */
import { getRagDeps } from '../deps';
import { assertObjectKey, getObjectStore } from '../ingest/object-store';
import type { MembershipDb } from '../tenant/membership';
import { accessTableFilter, resolveAccessScope, scopeAccessFilter } from '../tenant/access';
import { parseTenantKey } from '../tenant/embed';
import { resolveTenantScope } from '../tenant/resolve-chat';
import { scopeKey } from '../tenant/scope';
import { sourceLinksLimits } from './config';

export type OriginalKind = 'pdf' | 'file';

export interface OpenableOriginal {
  documentId: string;
  key: string;
  kind: OriginalKind;
}

type QueryResult = { data: unknown; error: unknown };

interface SourceLinksQuery extends PromiseLike<QueryResult> {
  select(columns: string): SourceLinksQuery;
  eq(column: string, value: unknown): SourceLinksQuery;
  in(column: string, values: readonly unknown[]): SourceLinksQuery;
  not(column: string, operator: string, value: unknown): SourceLinksQuery;
  overlaps(column: string, value: readonly string[]): SourceLinksQuery;
  abortSignal(signal: AbortSignal): SourceLinksQuery;
}

/** The service-role reads this module makes; tests inject a fake. */
export interface SourceLinksDb {
  from(table: string): SourceLinksQuery;
  rpc?(fn: string, args?: Record<string, unknown>): unknown;
}

export interface ResolveOpenableOriginalsInput {
  documentIds: readonly unknown[];
  userId: string;
  signal?: AbortSignal;
  admin?: SourceLinksDb | null;
}

type RefusalReason = 'tenant_mismatch' | 'tenant_limit' | 'access_unavailable' | 'lookup_failed' | 'key_outside_tenant';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_TENANTS_PER_CALL = 5;
const LOOKUP_TIMEOUT_MS = 10_000;

function warn(reason: string, count: number): void {
  console.warn('[Source Links] originals refused', { reason, count });
}

function asRows(data: unknown): Array<Record<string, unknown>> {
  return Array.isArray(data) ? data.filter((row): row is Record<string, unknown> => typeof row === 'object' && row !== null) : [];
}

/** `pdf` opens inline at a page; every other original is downloaded (D-16). */
export function originalKindOf(key: string): OriginalKind {
  return key.toLowerCase().endsWith('.pdf') ? 'pdf' : 'file';
}

function keyInsideTenant(key: unknown, tenantKey: string): key is string {
  if (typeof key !== 'string' || !key.startsWith(`${tenantKey}/`)) return false;
  try {
    assertObjectKey(key);
    return true;
  } catch {
    return false;
  }
}

async function openableInTenant(
  admin: SourceLinksDb,
  tenantKey: string,
  ids: string[],
  userId: string,
  signal: AbortSignal,
  injected: boolean,
): Promise<{ found: OpenableOriginal[] } | { refused: RefusalReason }> {
  const tenant = parseTenantKey(tenantKey);
  if (!tenant) return { refused: 'tenant_mismatch' };
  const resolved = await resolveTenantScope({
    requestedOrganizationId: tenant.kind === 'org' ? tenant.organizationId : null,
    getUser: async () => ({ id: userId }),
    signal,
    ...(injected ? { admin: admin as unknown as MembershipDb } : {}),
  });
  if (!resolved.ok) return { refused: resolved.status === 503 ? 'lookup_failed' : 'tenant_mismatch' };
  if (!resolved.scope || scopeKey(resolved.scope) !== tenantKey) return { refused: 'tenant_mismatch' };

  const access = await resolveAccessScope({
    scope: resolved.scope,
    identity: { kind: 'user', userId },
    signal,
    ...(injected ? { admin: admin as never } : {}),
  });
  if (!access.ok) return { refused: 'access_unavailable' };
  const keys = accessTableFilter(scopeAccessFilter(access.scope));

  let query = admin
    .from('documents')
    .select('id, tenant_key, original_path')
    .in('id', ids)
    .eq('tenant_key', tenantKey)
    .eq('is_current', true)
    .eq('status', 'ready')
    .not('original_path', 'is', null);
  if (keys !== null) query = query.overlaps('access_groups', keys);
  const { data, error } = await query.abortSignal(signal);
  if (error) return { refused: 'lookup_failed' };

  const asked = new Set(ids);
  const found: OpenableOriginal[] = [];
  let outside = 0;
  for (const row of asRows(data)) {
    const id = typeof row.id === 'string' ? row.id.toLowerCase() : null;
    if (id === null || !asked.has(id) || row.tenant_key !== tenantKey) continue;
    if (!keyInsideTenant(row.original_path, tenantKey)) {
      outside += 1;
      continue;
    }
    found.push({ documentId: id, key: row.original_path, kind: originalKindOf(row.original_path) });
  }
  if (outside > 0) warn('key_outside_tenant', outside);
  return { found };
}

/**
 * D-13: the originals among `documentIds` that `userId` may open now, keyed by lower-case id. An id is kept only when its row is in a
 * tenant the user belongs to, its access groups cover the user, it is the current version, `ready` and has a stored original inside the
 * tenant prefix. Never throws: anything that fails leaves the affected ids out.
 */
export async function resolveOpenableOriginals(input: ResolveOpenableOriginalsInput): Promise<Map<string, OpenableOriginal>> {
  const result = new Map<string, OpenableOriginal>();
  if (typeof input.userId !== 'string' || !UUID_RE.test(input.userId)) return result;
  const userId = input.userId.toLowerCase();

  let limit: number;
  try {
    limit = sourceLinksLimits().maxDocumentIds;
  } catch {
    warn('config_invalid', 1);
    return result;
  }
  const ids = [
    ...new Set(
      input.documentIds
        .filter((id): id is string => typeof id === 'string' && UUID_RE.test(id.trim()))
        .map((id) => id.trim().toLowerCase()),
    ),
  ].slice(0, limit);
  if (ids.length === 0) return result;

  const signal = input.signal ? AbortSignal.any([input.signal, AbortSignal.timeout(LOOKUP_TIMEOUT_MS)]) : AbortSignal.timeout(LOOKUP_TIMEOUT_MS);
  const injected = input.admin !== undefined;
  let admin: SourceLinksDb | null;
  try {
    admin = injected ? (input.admin ?? null) : (getRagDeps().adminClient() as unknown as SourceLinksDb | null);
  } catch {
    admin = null;
  }
  if (!admin) {
    warn('lookup_failed', ids.length);
    return result;
  }

  const byTenant = new Map<string, string[]>();
  try {
    signal.throwIfAborted();
    const { data, error } = await admin.from('documents').select('id, tenant_key').in('id', ids).abortSignal(signal);
    if (error) {
      warn('lookup_failed', ids.length);
      return result;
    }
    const asked = new Set(ids);
    for (const row of asRows(data)) {
      const id = typeof row.id === 'string' ? row.id.toLowerCase() : null;
      if (id === null || !asked.has(id) || typeof row.tenant_key !== 'string') continue;
      byTenant.set(row.tenant_key, [...(byTenant.get(row.tenant_key) ?? []), id]);
    }
  } catch {
    warn('lookup_failed', ids.length);
    return result;
  }

  let tenants = 0;
  for (const [tenantKey, tenantIds] of byTenant) {
    tenants += 1;
    if (tenants > MAX_TENANTS_PER_CALL) {
      warn('tenant_limit', tenantIds.length);
      continue;
    }
    try {
      const outcome = await openableInTenant(admin, tenantKey, tenantIds, userId, signal, injected);
      if ('refused' in outcome) {
        warn(outcome.refused, tenantIds.length);
        continue;
      }
      for (const original of outcome.found) result.set(original.documentId, original);
    } catch {
      warn(signal.aborted ? 'aborted' : 'lookup_failed', tenantIds.length);
    }
  }
  return result;
}

function storageOrigin(): string | null {
  try {
    const raw = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
    return raw.trim() === '' ? null : new URL(raw).origin;
  } catch {
    return null;
  }
}

/**
 * D-16, D-17: the redirect target for an original the caller may open, or null. Checks that the object exists, signs it for the configured
 * lifetime (download for every kind except pdf), requires the storage origin and adds `#page=N` to a pdf. The URL is never logged.
 */
export async function signOriginal(
  original: OpenableOriginal,
  options: { page?: number | null; signal?: AbortSignal } = {},
): Promise<string | null> {
  let reason = 'sign_failed';
  try {
    const limits = sourceLinksLimits();
    const origin = storageOrigin();
    if (origin === null) {
      reason = 'storage_unconfigured';
      throw new Error(reason);
    }
    assertObjectKey(original.key);
    const store = getObjectStore();
    if (!(await store.exists(original.key, { signal: options.signal }))) {
      reason = 'object_missing';
      throw new Error(reason);
    }
    const url = await store.signedUrl(original.key, {
      expiresIn: limits.signedUrlTtlSeconds,
      download: original.kind !== 'pdf',
      signal: options.signal,
    });
    if (url === null) {
      reason = 'object_missing';
      throw new Error(reason);
    }
    let parsed: URL;
    try {
      parsed = new URL(url);
    } catch {
      reason = 'origin_mismatch';
      throw new Error(reason);
    }
    if (parsed.origin !== origin || url.includes('#')) {
      reason = 'origin_mismatch';
      throw new Error(reason);
    }
    const page = options.page;
    const withPage =
      original.kind === 'pdf' && typeof page === 'number' && Number.isInteger(page) && page >= 1 && page <= limits.maxPage;
    return withPage ? `${url}#page=${page}` : url;
  } catch {
    console.warn('[Source Links] signing refused', { reason });
    return null;
  }
}
