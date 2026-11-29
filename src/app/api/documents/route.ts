import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { getSupabaseAdmin } from '@/lib/supabase';
import { isSingleTenant } from '@/lib/deployment-mode';
import { verifyUserOrganizationAccess } from '@/lib/auth/organization-handler';
import { countReadyChunks } from '@/lib/document-chunk-counts';
import {
  accessGroupsEnabled,
  accessTableFilter,
  documentAudiences,
  isAdminUser,
  resolveAccessScope,
  resolveTenantScope,
  scopeAccessFilter,
  type DocumentAudience,
  type RagAdminDb,
  type TenantScope,
} from '@/lib/rag';

export const runtime = 'nodejs';

type Row = Record<string, any>;
type Scope = (query: any) => any;

const IMAGE_EXTENSIONS = ['.png', '.jpg', '.jpeg', '.gif', '.webp', '.bmp', '.svg'];
const BASE_COLUMNS =
  'id, filename, created_at, organization_id, user_id, metadata, source, source_provider, source_file_id, source_connection_id, lineage_id, version, is_current, status';
const MAX_RULE_IDS = 20;
const MAX_RULE_ID_LENGTH = 64;
/** At most Supabase's default PostgREST max_rows; a project with a lower cap still pages correctly (see readAll). */
const LIST_PAGE_SIZE = 1000;
const LIST_MAX_PAGES = 200;

function ruleIdsOf(row: Row): string[] {
  const ids = row.metadata?.quarantine?.rule_ids;
  if (!Array.isArray(ids)) return [];
  return ids
    .filter((value): value is string => typeof value === 'string')
    .slice(0, MAX_RULE_IDS)
    .map((value) => value.slice(0, MAX_RULE_ID_LENGTH));
}

/**
 * One entry per lineage. The entry is the current version; a quarantined version the caller may see wins when it is newer
 * than the current one; a lineage with no current version (a first upload that is processing, failed or quarantined) is
 * listed by its newest visible version. A quarantined version the caller may not see is never a candidate.
 */
function pickEntries(rows: Row[], canSeeQuarantined: (row: Row) => boolean): Row[] {
  const groups = new Map<string, Row[]>();
  for (const row of rows) {
    const key = String(row.lineage_id ?? row.id);
    const group = groups.get(key);
    if (group) group.push(row);
    else groups.set(key, [row]);
  }
  const entries: Row[] = [];
  for (const group of groups.values()) {
    const visible = group.filter((row) => row.status !== 'quarantined' || canSeeQuarantined(row));
    const current = visible.find((row) => row.is_current === true && row.status !== 'quarantined');
    const candidates = current
      ? [current, ...visible.filter((row) => row.status === 'quarantined' && row.version > current.version)]
      : visible;
    if (candidates.length === 0) continue;
    entries.push(candidates.reduce((best, row) => (row.version > best.version ? row : best)));
  }
  return entries;
}

/** D-15: the caller's access for the list; null while RAG_DOC_ACCESS_GROUPS is off (today's list). */
interface ListAccess {
  keys: readonly string[] | null;
  admin: boolean;
  scope: TenantScope;
}

type AccessOutcome = { ok: true; access: ListAccess | null } | { ok: false; response: Response };

const ACCESS_UNAVAILABLE = () => NextResponse.json({ error: 'access_groups_unavailable' }, { status: 503 });

async function listAccess(request: NextRequest, userId: string | null, organizationId: string | null): Promise<AccessOutcome> {
  if (!accessGroupsEnabled()) return { ok: true, access: null };
  const tenant = await resolveTenantScope({
    requestedOrganizationId: organizationId,
    getUser: async () => (userId ? { id: userId } : null),
    signal: request.signal,
  });
  if (!tenant.ok || !tenant.scope) return { ok: false, response: ACCESS_UNAVAILABLE() };
  const resolved = await resolveAccessScope({
    scope: tenant.scope,
    identity: userId ? { kind: 'user', userId } : { kind: 'anonymous' },
    signal: request.signal,
  });
  if (!resolved.ok) return { ok: false, response: ACCESS_UNAVAILABLE() };
  const filter = scopeAccessFilter(resolved.scope);
  return { ok: true, access: { keys: accessTableFilter(filter), admin: filter.mode === 'admin_all', scope: resolved.scope } };
}

function withAccess(scope: Scope, access: ListAccess | null): Scope {
  const keys = access?.keys ?? null;
  if (keys === null) return scope;
  return (query) => scope(query).overlaps('access_groups', keys);
}

function isRestricted(groups: unknown): boolean {
  return !(Array.isArray(groups) && groups.length === 1 && groups[0] === 'all');
}

function audienceView(audience: DocumentAudience | undefined): Row | null {
  if (!audience) return null;
  return {
    kind: audience.kind,
    groups: audience.groupIds.map((id, index) => ({ id, name: audience.groupNames[index] ?? null })),
    peopleCount: audience.peopleCount,
    fallbackReason: audience.fallbackReason,
  };
}

/** D-15, UI-SPEC decision 6: `restricted` for every caller; the audience view and the connector flag for access admins only. */
async function withAccessFields(
  documents: Row[],
  access: ListAccess | null,
  admin: NonNullable<ReturnType<typeof getSupabaseAdmin>>,
  signal: AbortSignal,
): Promise<Row[]> {
  if (!access) return documents;
  const audiences = new Map<string, DocumentAudience>();
  if (access.admin && documents.length > 0) {
    const ids = documents.map((doc) => String(doc.id));
    for (const audience of await documentAudiences(access.scope, ids, { db: () => admin as never, signal })) {
      audiences.set(audience.documentId, audience);
    }
  }
  return documents.map(({ access_groups: groups, ...doc }) => {
    const restricted = isRestricted(groups);
    if (!access.admin) return { ...doc, restricted };
    const audience = audiences.get(String(doc.id).toLowerCase());
    return { ...doc, restricted, audience: audienceView(audience), connectorManaged: audience?.connectorManaged ?? false };
  });
}

/**
 * Every row of a documents read. PostgREST caps each response at max_rows and still answers 200, so one unranged select silently
 * drops rows past the cap. Pages by id (keyset, stable under concurrent writes) and stops only at an empty page, so a cap below
 * LIST_PAGE_SIZE cannot end the loop early. A failed page fails the whole read: the list is never returned in part.
 */
async function readAll(build: () => any, signal: AbortSignal): Promise<{ data: Row[]; error: { message: string } | null }> {
  const rows: Row[] = [];
  let after: string | null = null;
  for (let page = 0; page < LIST_MAX_PAGES; page += 1) {
    let query = build();
    if (after !== null) query = query.gt('id', after);
    const { data, error } = await query.order('id', { ascending: true }).limit(LIST_PAGE_SIZE).abortSignal(signal);
    if (error) return { data: [], error };
    const batch: Row[] = data ?? [];
    if (batch.length === 0) return { data: rows, error: null };
    rows.push(...batch);
    after = String(batch[batch.length - 1].id);
  }
  return { data: [], error: { message: `more than ${LIST_MAX_PAGES * LIST_PAGE_SIZE} rows` } };
}

function isImageFilename(filename: unknown): boolean {
  const lower = typeof filename === 'string' ? filename.toLowerCase() : '';
  return IMAGE_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

async function listDocuments(input: {
  admin: NonNullable<ReturnType<typeof getSupabaseAdmin>>;
  scope: Scope;
  canSeeQuarantined: (row: Row) => boolean;
  exposeOwner: boolean;
  label: string;
  access: ListAccess | null;
  signal: AbortSignal;
}): Promise<Row[]> {
  const { admin, canSeeQuarantined, exposeOwner, label, access } = input;
  const scope = withAccess(input.scope, access);
  const columns = access ? `${BASE_COLUMNS}, access_groups` : BASE_COLUMNS;
  const statusFixEnabled = process.env.CONFIG_UI_STATUS_FIX !== 'false';

  // Current versions, plus the non-current rows a first upload can be in. Superseded ready versions are not read.
  const currentQuery = readAll(() => scope(admin.from('documents').select(columns).eq('is_current', true).neq('status', 'deleted')), input.signal);
  const headQuery = statusFixEnabled
    ? readAll(
        () => scope(admin.from('documents').select(columns).eq('is_current', false).in('status', ['processing', 'quarantined', 'failed'])),
        input.signal,
      )
    : Promise.resolve({ data: [], error: null });
  const [current, head] = await Promise.all([currentQuery, headQuery]);
  for (const result of [current, head]) {
    if (result.error) {
      console.error('Error fetching documents:', result.error);
      throw new Error(`Error fetching documents: ${result.error.message}`);
    }
  }

  // With the status fix off the list keeps today's shape, which has no status, so only ready rows are listed.
  const rows: Row[] = [...(current.data ?? []), ...(head.data ?? [])].filter((row: Row) => statusFixEnabled || row.status === 'ready');
  const entries = pickEntries(rows, canSeeQuarantined);

  const counted = entries.filter((row) => row.status !== 'quarantined').map((row) => String(row.id));
  const counts = await countReadyChunks(admin, counted, 'Documents');

  const documents = entries.map((row): Row => {
    if (row.status === 'quarantined') {
      // Whitelisted fields only: no content, snippet, preview or metadata of a quarantined document leaves the server.
      return {
        id: row.id,
        filename: row.filename,
        created_at: row.created_at,
        ...(exposeOwner && { organization_id: row.organization_id ?? null, user_id: row.user_id }),
        metadata: {},
        source: row.source,
        source_provider: row.source_provider,
        version: row.version,
        chunk_count: 0,
        status: 'quarantined',
        quarantine: { rule_ids: ruleIdsOf(row) },
        ...(access && { access_groups: row.access_groups }),
      };
    }

    const count = counts.get(String(row.id)) ?? null;

    const { lineage_id: _lineage, is_current: _current, status: _status, ...rest } = row;
    const base: Row = rest;
    if (!exposeOwner) {
      delete base.user_id;
      delete base.organization_id;
    }

    if (count === null) {
      return { ...base, chunk_count: 0, ...(statusFixEnabled && { status: 'unknown' as const }) };
    }

    // The status comes from the column. A ready document with no current ready chunk is still being filled (today's rule);
    // a chunk count never makes a document ready.
    const status = row.status === 'ready' && !(count > 0) ? 'processing' : row.status;
    return { ...base, chunk_count: count, ...(statusFixEnabled && { status }) };
  });

  if (process.env.NODE_ENV === 'development') {
    const totalChunks = documents.reduce((sum, doc) => sum + (doc.chunk_count || 0), 0);
    console.log(`Documents (${label}): ${documents.length} docs, ${totalChunks} total chunks`);
  }

  // Image documents are managed via the Image RAG section
  const listed = documents
    .filter((doc) => !isImageFilename(doc.filename))
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  return withAccessFields(listed, access, admin, input.signal);
}

export async function GET(request: NextRequest) {
  try {
    // Use authenticated client for workspace filtering
    const supabase = await createClient();
    const supabaseAdmin = getSupabaseAdmin();

    if (!supabaseAdmin) {
      throw new Error('Supabase admin client not initialized');
    }

    // SINGLE-TENANT MODE: shared knowledge base, no user/org filtering. The list stays open as before; a quarantined
    // document is listed only to a deployment administrator or the user who uploaded it.
    if (isSingleTenant()) {
      let userId: string | null = null;
      let admin = false;
      try {
        const { data } = await supabase.auth.getUser();
        userId = data?.user?.id ?? null;
        if (userId) admin = await isAdminUser(supabaseAdmin as unknown as RagAdminDb, userId, request.signal);
      } catch {
        admin = false;
      }
      const access = await listAccess(request, userId, null);
      if (!access.ok) return access.response;
      const documents = await listDocuments({
        admin: supabaseAdmin,
        scope: (query) => query,
        canSeeQuarantined: (row) => admin || (userId !== null && row.user_id === userId),
        exposeOwner: false,
        label: 'single-tenant',
        access: access.access,
        signal: request.signal,
      });
      return NextResponse.json({ documents });
    }

    // MULTI-TENANT MODE: User/org filtering required
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    // Get organization_id from query params (null = personal workspace)
    const { searchParams } = new URL(request.url);
    const orgIdParam = searchParams.get('organization_id');

    let scope: Scope;
    if (orgIdParam === 'null' || orgIdParam === null || orgIdParam === undefined) {
      // Personal Workspace (flat): no organization, just user_id
      scope = (query) => query.is('organization_id', null).eq('user_id', user.id);
    } else {
      // Personal Project or Team Workspace: validate access, then filter by organization_id.
      const access = await verifyUserOrganizationAccess(user.id, orgIdParam);

      if (!access.hasAccess) {
        return NextResponse.json(
          { error: 'You are not a member of this organization. Select a workspace that belongs to the signed-in user, or invite this user to the selected workspace before listing documents.' },
          { status: 403 }
        );
      }

      scope = (query) => query.eq('organization_id', orgIdParam);
    }

    const access = await listAccess(request, user.id, orgIdParam === 'null' ? null : orgIdParam);
    if (!access.ok) return access.response;
    const documents = await listDocuments({
      admin: supabaseAdmin,
      scope,
      canSeeQuarantined: (row) => row.user_id === user.id,
      exposeOwner: true,
      label: 'multi-tenant',
      access: access.access,
      signal: request.signal,
    });
    return NextResponse.json({ documents });
  } catch (error) {
    console.error("Error listing documents:", error);
    return NextResponse.json({
      error: "Failed to list documents",
      details: error instanceof Error ? error.message : String(error)
    }, { status: 500 });
  }
}
