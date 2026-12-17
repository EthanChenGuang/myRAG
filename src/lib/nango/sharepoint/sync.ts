import type { getSupabaseAdmin } from '@/lib/supabase';
import { logger } from '@/lib/logger';
import { nangoPipeline, type ProcessDocumentOptions } from '../document-adapter';
import { nangoOwnerScope } from '@/lib/rag';
import {
    DELETION_BATCH_SIZE,
    applySourceDeletions,
    guardListingRemoval,
    type SourceConnectionRow,
    type SyncRecordRow,
} from '../source-deletions';
import type { NangoFileRecord, SyncStats } from '../types';
import { purgeTombstoneCheck, skipByTombstone, unchangedRecordWithdrawn } from '../purge-tombstone';
import { isSharePointProvider, sharePointIntegrationKey, type SharePointProvider } from './config';
import {
    GraphDeltaFeed,
    clearDeltaCursor,
    clearDeselectedDeltaCursors,
    commitDeltaCursor,
    readDeltaCursor,
    type GraphChangePage,
    type GraphSourceChange,
} from './delta';
import { graphGet, nangoGraphTransport, pathAndQueryOf, type GraphTransport } from './graph';
import type { PermissionSyncSummary } from '../permission-sync';
import { parentMapOf, scopeOf, type DriveSelection, type ParentMap, type ScopeVerdict } from './scope';

/**
 * SharePoint Online / OneDrive for Business sync over the Graph drive delta (Phase 6.3, D-21, D-22, D-40, DATA-25).
 *
 * Per selected drive: read from the stored link, remove deleted items through the one deletion entry point (origin
 * change_feed), ingest added and changed in-scope files through the existing ingest path, and commit the link only
 * after the page set applied without a failure. A token-less enumeration that completes (first sync, after a 410, or
 * resumed across reads) is a full listing: synced files absent from it, or no longer in the selection, go through the
 * D-09 guarded removal, and a paused removal leaves the link uncommitted. State kept on the connection row
 * (`nango_connections.metadata`): `source_parents` (folder parent map per drive, D-22 scope walks) and
 * `source_enumeration` (file ids seen by a token-less enumeration that a deadline cut, so a resumed full listing is the
 * union of all its reads).
 */

type SupabaseAdmin = NonNullable<ReturnType<typeof getSupabaseAdmin>>;

const LOG = 'SharePoint';
const DEFAULT_DEADLINE_MS = 50_000;
const SYNCED_STATUSES = ['completed', 'processing'];
/** Most folder parent entries kept per drive on the connection row; beyond it scope walks fall back to unknown. */
export const MAX_STORED_PARENTS = 50_000;
/** Most file ids an interrupted enumeration keeps; beyond it the enumeration is not used as a full listing. */
export const MAX_ENUMERATION_IDS = 100_000;

export interface SharePointConnectionRow extends SourceConnectionRow {
    metadata?: unknown;
}

/** Helpers that live in sync-manager.ts and are shared with the other providers. */
export interface SharePointSyncHooks {
    markSourceSeen: (
        admin: SupabaseAdmin,
        input: { userId: string; connectionId: string; fileId: string; documentId: string | null | undefined; modifiedAt?: string | null; etag?: string | null },
    ) => Promise<void>;
    isSupportedFile: (name: string) => boolean;
    ownerOnlyLabel: (userId: string) => string[];
    processDocument: (name: string, content: Buffer, options: ProcessDocumentOptions) => Promise<string>;
    fetchContent: (provider: SharePointProvider, connectionId: string, file: NangoFileRecord) => Promise<Buffer>;
    /**
     * D-23: reads the item's Graph permissions and applies them to the document through Phase 4.3's connector mapping
     * (syncSourcePermissions). Absent, the copy keeps the owner-only label it was written with. Throws only when even the
     * closed fallback could not be applied.
     */
    syncPermissions?: (
        admin: SupabaseAdmin,
        input: { provider: SharePointProvider; connectionId: string; userId: string; fileId: string; driveId: string; documentId: string; transport: GraphTransport; signal?: AbortSignal },
        stats: SyncStats,
    ) => Promise<PermissionSyncSummary | null>;
}

export interface SharePointSyncOptions {
    deadlineMs?: number;
    signal?: AbortSignal;
    /** Tests pass the fake Graph; production uses `nango.proxy`. */
    transport?: GraphTransport;
    now?: () => number;
    sleep?: (ms: number, signal?: AbortSignal) => Promise<void>;
}

export interface SharePointSyncResult extends SyncStats {
    /** Drives whose link was committed in this run. */
    committedDrives: string[];
    /** True when a full-listing removal was paused for confirmation. */
    paused: boolean;
    /** Documents left to their owner because the permission list was the non-owner caller's partial view (D-23). */
    permissionsRestricted: number;
}

interface StoredSyncRecord extends SyncRecordRow {
    status?: string;
    metadata?: Record<string, unknown> | null;
}

interface DriveRun {
    driveId: string;
    page: GraphChangePage | null;
    failed: boolean;
    /** File ids an earlier, interrupted read of the same token-less enumeration saw. */
    priorIds: string[];
    /** True when this read finished a token-less enumeration (with its earlier reads). */
    fullListing: boolean;
    /** In-scope or unknown file ids of this read (present in the source). */
    presentIds: string[];
    parents: Map<string, string | null>;
    overflow: boolean;
    /** True when this read belongs to an enumeration that started without a delta link. */
    tokenlessStart: boolean;
}

const asRecord = (value: unknown): Record<string, unknown> =>
    value !== null && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {};

const entryList = (value: unknown, needsDrive: boolean): Array<{ id: string; name: string; driveId: string }> => {
    if (!Array.isArray(value)) return [];
    const entries: Array<{ id: string; name: string; driveId: string }> = [];
    for (const raw of value) {
        const entry = asRecord(raw);
        const id = typeof entry.id === 'string' ? entry.id.trim() : '';
        const driveId = typeof entry.driveId === 'string' ? entry.driveId.trim() : '';
        if (id === '' || id.length > 256 || (needsDrive && (driveId === '' || driveId.length > 256))) continue;
        entries.push({ id, name: typeof entry.name === 'string' ? entry.name : '', driveId });
    }
    return entries;
};

/** The selection stored by the connections route under `metadata.source_scope` (plan 06.3-13); null when absent. */
export function selectionOf(metadata: unknown): DriveSelection | null {
    const scope = asRecord(asRecord(metadata).source_scope);
    const sites = entryList(scope.sites, false).map(({ id, name }) => ({ id, name }));
    const drives = entryList(scope.drives, false).map(({ id, name }) => ({ id, name }));
    const folders = entryList(scope.folders, true);
    if (sites.length + drives.length + folders.length === 0) return null;
    return { sites, drives, folders };
}

function storedParents(metadata: unknown, driveId: string): Map<string, string | null> {
    const map = new Map<string, string | null>();
    const drive = asRecord(asRecord(asRecord(metadata).source_parents)[driveId]);
    for (const [id, parent] of Object.entries(drive)) {
        if (parent === null || typeof parent === 'string') map.set(id, parent);
    }
    return map;
}

function storedEnumeration(metadata: unknown, driveId: string): { ids: string[]; overflow: boolean } {
    const entry = asRecord(asRecord(asRecord(metadata).source_enumeration)[driveId]);
    const ids = Array.isArray(entry.present) ? entry.present.filter((id): id is string => typeof id === 'string') : [];
    return { ids, overflow: entry.overflow === true };
}

function abortError(): Error {
    const error = new Error('aborted');
    error.name = 'AbortError';
    return error;
}

/** Drive ids the selection reads: selected drives, drives of selected folders and the drives of selected sites. */
async function selectedDrives(
    selection: DriveSelection,
    transport: GraphTransport,
    options: { deadline: number; signal: AbortSignal; now: () => number; sleep?: SharePointSyncOptions['sleep'] },
): Promise<{ drives: string[]; resolved: boolean; siteOfDrive: Map<string, string> }> {
    const drives = new Set<string>([...selection.drives.map((drive) => drive.id), ...selection.folders.map((folder) => folder.driveId)]);
    const siteOfDrive = new Map<string, string>();
    let resolved = true;
    for (const site of selection.sites) {
        try {
            let endpoint: string | null = `/v1.0/sites/${encodeURIComponent(site.id)}/drives?$select=id`;
            for (let page = 0; endpoint && page < 50; page++) {
                const response = await graphGet(transport, endpoint, { signal: options.signal, deadline: options.deadline, now: options.now, sleep: options.sleep });
                const body = asRecord(response.data);
                for (const raw of Array.isArray(body.value) ? body.value : []) {
                    const id = asRecord(raw).id;
                    if (typeof id === 'string' && id !== '') {
                        drives.add(id);
                        siteOfDrive.set(id, site.id);
                    }
                }
                const next = body['@odata.nextLink'];
                endpoint = null;
                if (typeof next === 'string' && next !== '') endpoint = pathAndQueryOf(next);
            }
            if (endpoint) resolved = false;
        } catch (error) {
            if ((error as { name?: string } | null)?.name === 'AbortError') throw error;
            logger.warn(LOG, 'Site drives could not be listed', { error: error instanceof Error ? error.message.slice(0, 64) : 'unknown' });
            resolved = false;
        }
    }
    return { drives: [...drives], resolved, siteOfDrive };
}

async function loadSyncRecords(admin: SupabaseAdmin, connection: SourceConnectionRow): Promise<StoredSyncRecord[] | null> {
    const { data, error } = await admin
        .from('nango_sync_records')
        .select('id, file_id, file_name, document_id, status, metadata')
        .eq('connection_id', connection.connection_id)
        .eq('user_id', connection.user_id);
    if (error) {
        logger.error(LOG, 'Sync records could not be read', { code: (error as { code?: string }).code ?? null });
        return null;
    }
    return (data ?? []) as StoredSyncRecord[];
}

const recordDrive = (record: StoredSyncRecord): string | null => {
    const drive = asRecord(record.metadata).drive_id;
    return typeof drive === 'string' && drive !== '' ? drive : null;
};

/** Files whose stored parent chain reaches a deleted folder (Graph may report only the folder). */
function filesUnderDeletedFolders(records: StoredSyncRecord[], deletedFolders: Set<string>, parents: ParentMap, driveId: string): string[] {
    if (deletedFolders.size === 0) return [];
    const found: string[] = [];
    for (const record of records) {
        if (recordDrive(record) !== driveId) continue;
        const parent = asRecord(record.metadata).parent_id;
        let current: string | null | undefined = typeof parent === 'string' ? parent : undefined;
        const visited = new Set<string>();
        for (let depth = 0; depth < 256 && typeof current === 'string' && !visited.has(current); depth++) {
            if (deletedFolders.has(current)) {
                found.push(record.file_id);
                break;
            }
            visited.add(current);
            current = parents.get(current);
        }
    }
    return found;
}

async function removeChangeFeedDeletions(admin: SupabaseAdmin, connection: SourceConnectionRow, fileIds: string[]): Promise<{ removed: number; failed: boolean }> {
    let removed = 0;
    let failed = false;
    const unique = Array.from(new Set(fileIds));
    for (let start = 0; start < unique.length; start += DELETION_BATCH_SIZE) {
        const batch = unique.slice(start, start + DELETION_BATCH_SIZE);
        const result = await applySourceDeletions(connection, batch, 'change_feed', { admin });
        removed += result.removed;
        if (result.failed > 0 || result.deferred > 0) failed = true;
    }
    return { removed, failed };
}

async function writeConnectionState(
    admin: SupabaseAdmin,
    connection: SourceConnectionRow,
    update: (metadata: Record<string, unknown>) => Record<string, unknown>,
): Promise<boolean> {
    const { data, error } = await admin.from('nango_connections').select('metadata').eq('id', connection.id).single();
    if (error) {
        logger.warn(LOG, 'Connection state not read', { code: (error as { code?: string }).code ?? null });
        return false;
    }
    const next = update({ ...asRecord((data as { metadata?: unknown } | null)?.metadata) });
    const { error: writeError } = await admin
        .from('nango_connections')
        .update({ metadata: next, updated_at: new Date().toISOString() })
        .eq('id', connection.id)
        .eq('user_id', connection.user_id);
    if (writeError) {
        logger.warn(LOG, 'Connection state not stored', { code: (writeError as { code?: string }).code ?? null });
        return false;
    }
    return true;
}

function folderParentsOnly(parents: Map<string, string | null>, page: GraphChangePage, previous: Map<string, string | null>): Record<string, string | null> {
    const folders = new Set<string>(page.rootIds ?? []);
    for (const id of previous.keys()) folders.add(id);
    for (const change of page.changes) if (change.kind === 'folder' && !change.deleted) folders.add(change.fileId);
    const out: Record<string, string | null> = {};
    for (const id of folders) {
        if (parents.has(id)) out[id] = parents.get(id) ?? null;
    }
    return out;
}

interface PermissionContext {
    transport: GraphTransport;
    signal?: AbortSignal;
    now: () => number;
}

/** D-20, HR-01: an item's permissions are read again at least this often, whether or not its eTag changed. */
export const PERMISSION_RECHECK_MS = 24 * 60 * 60 * 1000;
/** Most unchanged items whose permissions one run reads again (oldest read first); the rest wait for the next run. */
export const MAX_PERMISSION_RECHECKS = 200;
/** First wait before a failed permission step is tried again; it doubles per failed attempt up to PERMISSION_RECHECK_MS. */
export const PERMISSION_RETRY_BASE_MS = 15 * 60 * 1000;
/** The recheck starts no item this close to the run's deadline, and every read is cut at the deadline (review RR-02). */
const RECHECK_DEADLINE_MARGIN_MS = 5_000;
/** Read failures a later run retries: the item keeps no read time, so the next sweep picks it up (MR-01). */
const TRANSIENT_PERMISSION_ERRORS = new Set(['fetch_failed', 'incomplete', 'match_failed', 'apply_failed']);

/**
 * D-23: the permission step on one file's document. Any outcome other than the mapped groups leaves the document to
 * its owner and the tenant admins (applyConnectorAccess); the item id is the only identifier logged. Returns the
 * record metadata to keep: the access summary and, unless the read failed in a way a later run may not repeat, the
 * read time. Null when no step ran.
 */
async function applyItemPermissions(
    admin: SupabaseAdmin,
    connection: SourceConnectionRow,
    provider: SharePointProvider,
    item: { fileId: string; driveId: string },
    documentId: string | null | undefined,
    hooks: SharePointSyncHooks,
    stats: SharePointSyncResult,
    context: PermissionContext,
): Promise<Record<string, unknown> | null> {
    if (!hooks.syncPermissions || typeof documentId !== 'string' || documentId === '') return null;
    const summary = await hooks.syncPermissions(
        admin,
        {
            provider,
            connectionId: connection.connection_id,
            userId: connection.user_id,
            fileId: item.fileId,
            driveId: item.driveId,
            documentId,
            transport: context.transport,
            signal: context.signal,
        },
        stats,
    );
    if (!summary) return null;
    if (summary.sourceError !== null) {
        if (summary.sourceError === 'restricted') stats.permissionsRestricted++;
        logger.warn(LOG, 'Item permissions not mapped; document kept to its owner and admins', { itemId: item.fileId, kind: summary.sourceError });
    }
    const retry = summary.sourceError !== null && TRANSIENT_PERMISSION_ERRORS.has(summary.sourceError);
    const at = new Date(context.now()).toISOString();
    return retry
        ? { access: summary, permissions_checked_at: null, permissions_attempted_at: at, permissions_failures: 1 }
        : { access: summary, permissions_checked_at: at, permissions_attempted_at: at, permissions_failures: 0 };
}

const timeOf = (value: unknown): number => (typeof value === 'string' ? Date.parse(value) : NaN);

/** The later of the last completed read and the last attempt; never-attempted records sort first (-Infinity). */
function lastTouched(record: StoredSyncRecord): number {
    const metadata = asRecord(record.metadata);
    const times = [timeOf(metadata.permissions_checked_at), timeOf(metadata.permissions_attempted_at)].filter(Number.isFinite);
    return times.length > 0 ? Math.max(...times) : -Infinity;
}

/**
 * Due when the last completed read is missing or older than PERMISSION_RECHECK_MS, and the last attempt is older than
 * its backoff (review RR-01): a record that keeps failing waits 15 min, 30 min, ... up to a day between attempts.
 */
function permissionsDue(record: StoredSyncRecord, nowMs: number): boolean {
    const metadata = asRecord(record.metadata);
    const checked = timeOf(metadata.permissions_checked_at);
    if (Number.isFinite(checked) && nowMs - checked < PERMISSION_RECHECK_MS) return false;
    const attempted = timeOf(metadata.permissions_attempted_at);
    if (!Number.isFinite(attempted)) return true;
    const failures = typeof metadata.permissions_failures === 'number' && metadata.permissions_failures > 0 ? Math.min(metadata.permissions_failures, 16) : 0;
    const wait = failures === 0 ? 0 : Math.min(PERMISSION_RECHECK_MS, PERMISSION_RETRY_BASE_MS * 2 ** (failures - 1));
    return nowMs - attempted >= wait;
}

/** Merges into the row's current metadata, not the snapshot loaded at the start of the run (review RR-03). */
async function writeRecordMetadata(admin: SupabaseAdmin, connection: SourceConnectionRow, record: StoredSyncRecord, patch: Record<string, unknown>): Promise<void> {
    const { data, error } = await admin
        .from('nango_sync_records')
        .select('metadata')
        .eq('user_id', connection.user_id)
        .eq('file_id', record.file_id)
        .single();
    if (error) throw new Error('sync record not read');
    const current = asRecord((data as { metadata?: unknown } | null)?.metadata);
    const { error: writeError } = await admin.from('nango_sync_records').update({
        metadata: { ...current, ...patch },
        updated_at: new Date().toISOString(),
    }).eq('user_id', connection.user_id).eq('file_id', record.file_id);
    if (writeError) throw new Error('sync record not stored');
}

/**
 * D-20, HR-01: a sharing change does not reach the drive delta (deltashowsharingchanges is not used) and does not
 * change an item's eTag reliably, so synced items whose last permission read is older than PERMISSION_RECHECK_MS (or
 * failed, after a backoff) are read again here, least recently tried first, at most MAX_PERMISSION_RECHECKS per run and
 * within the run's deadline. A revocation or
 * a removed mapping therefore narrows the copy within a day. Nothing here affects the delta link.
 */
async function recheckPermissions(
    admin: SupabaseAdmin,
    connection: SourceConnectionRow,
    provider: SharePointProvider,
    records: StoredSyncRecord[],
    skip: Set<string>,
    drives: Set<string>,
    hooks: SharePointSyncHooks,
    stats: SharePointSyncResult,
    context: PermissionContext & { deadline: number },
): Promise<void> {
    if (!hooks.syncPermissions) return;
    const nowMs = context.now();
    const stopAt = context.deadline - RECHECK_DEADLINE_MARGIN_MS;
    if (nowMs >= stopAt) return;
    const bounded = AbortSignal.timeout(Math.max(1, context.deadline - nowMs));
    const signal = context.signal ? AbortSignal.any([context.signal, bounded]) : bounded;
    const due = records
        .filter((record) => {
            const drive = recordDrive(record);
            return (record.status ?? 'completed') === 'completed' && typeof record.document_id === 'string' && record.document_id !== ''
                && drive !== null && drives.has(drive) && !skip.has(record.file_id) && permissionsDue(record, nowMs);
        })
        .sort((a, b) => lastTouched(a) - lastTouched(b))
        .slice(0, MAX_PERMISSION_RECHECKS);
    for (const record of due) {
        if (signal.aborted || context.now() >= stopAt) break;
        const at = new Date(context.now()).toISOString();
        const failures = asRecord(record.metadata).permissions_failures;
        const failed = { permissions_attempted_at: at, permissions_failures: (typeof failures === 'number' && failures > 0 ? failures : 0) + 1 };
        let patch: Record<string, unknown> | null;
        try {
            patch = await applyItemPermissions(admin, connection, provider, { fileId: record.file_id, driveId: recordDrive(record)! }, record.document_id, hooks, stats, { ...context, signal });
            // No step for this record (not this file's own copy): nothing changes until its document does, so it waits a full interval.
            if (!patch) patch = { permissions_checked_at: at, permissions_attempted_at: at, permissions_failures: 0 };
            else if (patch.permissions_checked_at === null) patch = { ...patch, ...failed };
        } catch {
            logger.error(LOG, 'Permission recheck failed; retried after a backoff', { itemId: record.file_id });
            patch = failed;
        }
        try {
            await writeRecordMetadata(admin, connection, record, patch);
        } catch {
            logger.warn(LOG, 'Permission recheck time not stored', { itemId: record.file_id });
        }
    }
}

async function ingestFile(
    admin: SupabaseAdmin,
    connection: SourceConnectionRow,
    provider: SharePointProvider,
    change: GraphSourceChange,
    records: Map<string, StoredSyncRecord>,
    hooks: SharePointSyncHooks,
    stats: SharePointSyncResult,
    context: PermissionContext,
    permissionsDone: Set<string>,
): Promise<boolean> {
    const name = change.name ?? change.fileId;
    const existing = records.get(change.fileId);
    const existingMetadata = asRecord(existing?.metadata);
    const userId = connection.user_id;
    const connectionId = connection.connection_id;
    if (existing && existing.status === 'completed' && change.etag && existingMetadata.etag === change.etag) {
        const documentId = typeof existing.document_id === 'string' ? existing.document_id : null;
        const skippedBefore = stats.skipped;
        if (await unchangedRecordWithdrawn(admin, { userId, connectionId, fileId: change.fileId, documentId }, stats)) return stats.skipped === skippedBefore;
        await hooks.markSourceSeen(admin, { userId, connectionId, fileId: change.fileId, documentId: existing.document_id, modifiedAt: change.modifiedAt, etag: change.etag });
        stats.skipped++;
        return true;
    }
    // D-35: an admin-purged file is not downloaded again; a failed lookup skips it and keeps the link uncommitted.
    const tombstone = await purgeTombstoneCheck(userId, connectionId)(change.fileId);
    if (skipByTombstone(tombstone, stats)) return tombstone === 'withdrawn';
    const metadata: Record<string, unknown> = {
        drive_id: change.driveId,
        ...(change.siteId ? { site_id: change.siteId } : {}),
        ...(change.parentId ? { parent_id: change.parentId } : {}),
        ...(change.modifiedAt ? { modified_at: change.modifiedAt } : {}),
    };
    let permissionsTried = false;
    try {
        await admin.from('nango_sync_records').upsert({
            user_id: userId,
            connection_id: connectionId,
            provider,
            file_id: change.fileId,
            file_name: name,
            status: 'processing',
            metadata,
            updated_at: new Date().toISOString(),
        }, { onConflict: 'user_id,file_id' });

        const file: NangoFileRecord = { id: change.fileId, name, drive_id: change.driveId, modified_at: change.modifiedAt, etag: change.etag } as NangoFileRecord;
        const content = await hooks.fetchContent(provider, connectionId, file);
        const documentId = await hooks.processDocument(name, content, {
            userId,
            source: 'nango',
            sourceProvider: provider,
            sourceFileId: change.fileId,
            sourceConnectionId: connectionId,
            nangoConnectionId: connectionId,
            nangoFolderId: change.parentId,
            accessKeys: hooks.ownerOnlyLabel(userId),
        });
        // D-23: a changed item's permissions are read and replace its groups (unchanged items: recheckPermissions).
        permissionsTried = true;
        permissionsDone.add(change.fileId);
        const access = await applyItemPermissions(admin, connection, provider, change, documentId, hooks, stats, context);
        await hooks.markSourceSeen(admin, { userId, connectionId, fileId: change.fileId, documentId, modifiedAt: change.modifiedAt, etag: change.etag });
        await admin.from('nango_sync_records').update({
            document_id: documentId,
            status: 'completed',
            metadata: { ...metadata, ...(change.etag ? { etag: change.etag } : {}), ...(access ?? {}) },
            last_synced_at: new Date().toISOString(),
            error_message: null,
            updated_at: new Date().toISOString(),
        }).eq('user_id', userId).eq('file_id', change.fileId);
        stats.processed++;
        return true;
    } catch (error) {
        logger.error(LOG, 'File not synced', { error: error instanceof Error ? error.name : 'unknown' });
        // The old copy of a changed item must not keep a label wider than the source now has (D-23); once per file,
        // and not for a cancelled run, whose read would close the copy for the cancellation rather than the source.
        if (!permissionsTried && !context.signal?.aborted) {
            try {
                permissionsDone.add(change.fileId);
                await applyItemPermissions(admin, connection, provider, change, existing?.document_id, hooks, stats, context);
            } catch {
                logger.error(LOG, 'Permission step failed for the earlier copy', { itemId: change.fileId });
            }
        }
        await admin.from('nango_sync_records').update({
            status: 'failed',
            error_message: error instanceof Error ? error.message.slice(0, 500) : 'Unknown error',
            updated_at: new Date().toISOString(),
        }).eq('user_id', userId).eq('file_id', change.fileId);
        stats.failed++;
        return false;
    }
}

/** Reads the connection a SharePoint sync runs for; the owner comes from this row only. */
async function loadConnection(admin: SupabaseAdmin, connectionId: string): Promise<SharePointConnectionRow | null> {
    const { data, error } = await admin
        .from('nango_connections')
        .select('id, connection_id, user_id, provider, deletion_mode, metadata')
        .eq('connection_id', connectionId)
        .single();
    const row = data as SharePointConnectionRow | null;
    if (error || !row || typeof row.user_id !== 'string' || row.user_id === '' || typeof row.id !== 'string') return null;
    return { ...row, connection_id: connectionId };
}

/**
 * One sync of a SharePoint or OneDrive connection. The caller checks the switch (isSharePointEnabled) first.
 */
export async function syncSharePointConnection(
    connectionId: string,
    admin: SupabaseAdmin,
    hooks: SharePointSyncHooks,
    options: SharePointSyncOptions = {},
): Promise<SharePointSyncResult> {
    const result: SharePointSyncResult = { processed: 0, failed: 0, skipped: 0, deleted: 0, failClosed: 0, committedDrives: [], paused: false, permissionsRestricted: 0 };
    const connection = await loadConnection(admin, connectionId);
    if (!connection) throw new Error(`Connection not found: ${connectionId}`);
    if (!isSharePointProvider(connection.provider)) throw new Error('Connection provider is not SharePoint or OneDrive');
    const provider = connection.provider;
    if (nangoPipeline() === 'unified') {
        const owner = nangoOwnerScope({ ownerUserId: connection.user_id });
        if (!owner.ok) throw new Error(`Connection owner cannot be a tenant (${owner.reason}): ${connectionId}`);
    }
    const selection = selectionOf(connection.metadata);
    if (!selection) {
        logger.debug(LOG, 'No selection stored for this connection; nothing to sync');
        return result;
    }

    const now = options.now ?? Date.now;
    const deadline = now() + (options.deadlineMs ?? DEFAULT_DEADLINE_MS);
    const signal = options.signal ?? new AbortController().signal;
    const transport = options.transport ?? nangoGraphTransport(sharePointIntegrationKey(provider), connectionId);

    const { drives, resolved, siteOfDrive } = await selectedDrives(selection, transport, { deadline, signal, now, sleep: options.sleep });
    if (resolved) {
        try {
            const cleared = await clearDeselectedDeltaCursors(admin, connection.id, drives);
            if (cleared > 0) logger.info(LOG, 'Delta links of deselected drives dropped', { drives: cleared });
        } catch (error) {
            logger.warn(LOG, 'Delta links of deselected drives not dropped', { error: error instanceof Error ? error.message.slice(0, 64) : 'unknown' });
        }
    }
    const loadedRecords = await loadSyncRecords(admin, connection);
    if (loadedRecords === null) throw new Error('Sync records could not be read');
    const recordsById = new Map(loadedRecords.map((record) => [record.file_id, record]));
    const permissionsDone = new Set<string>();
    const removedIds = new Set<string>();

    const runs: DriveRun[] = [];
    for (const driveId of drives) {
        if (signal.aborted) throw abortError();
        const run: DriveRun = { driveId, page: null, failed: false, priorIds: [], fullListing: false, presentIds: [], parents: new Map(), overflow: false, tokenlessStart: false };
        runs.push(run);
        const key = { connectionRowId: connection.id, driveId };
        let feedFailed = false;
        try {
            const cursor = await readDeltaCursor(admin, key);
            const stored = storedParents(connection.metadata, driveId);
            const tokenless = cursor.deltaLink === null;
            if (tokenless && cursor.nextLink !== null) {
                const prior = storedEnumeration(connection.metadata, driveId);
                run.priorIds = prior.ids;
                run.overflow = prior.overflow;
            }
            let resynced = false;
            const feed = new GraphDeltaFeed({
                provider,
                driveId,
                transport,
                now,
                sleep: options.sleep,
                onResync: async () => {
                    resynced = true;
                    await clearDeltaCursor(admin, key);
                },
            });
            const page = await feed.read({ connectionId, cursor: cursor.deltaLink, nextLink: cursor.nextLink, deadline, signal });
            run.tokenlessStart = tokenless || resynced || page.resynced;
            if (resynced || page.resynced) {
                run.priorIds = [];
                run.overflow = false;
            }
            run.page = page;
            const parents = parentMapOf(page.changes as GraphSourceChange[], resynced ? new Map() : stored, page.rootIds);
            run.parents = parents;

            const deletedFiles: string[] = [];
            const deletedFolders = new Set<string>();
            const files: GraphSourceChange[] = [];
            for (const change of page.changes as GraphSourceChange[]) {
                if (change.deleted) {
                    if (change.kind === 'folder') deletedFolders.add(change.fileId);
                    else deletedFiles.push(change.fileId);
                } else if (change.kind === 'file') {
                    files.push(change);
                }
            }
            deletedFiles.push(...filesUnderDeletedFolders(loadedRecords, deletedFolders, stored, driveId));

            // Only ids this connection synced: a deleted item that was never synced changes nothing.
            const syncedDeletions = deletedFiles.filter((fileId) => recordsById.has(fileId));
            if (syncedDeletions.length > 0) {
                syncedDeletions.forEach((fileId) => removedIds.add(fileId));
                const removal = await removeChangeFeedDeletions(admin, connection, syncedDeletions);
                result.deleted += removal.removed;
                if (removal.failed) run.failed = true;
            }

            for (const change of files) {
                if (signal.aborted) throw abortError();
                const verdict: ScopeVerdict = scopeOf(
                    { fileId: change.fileId, parentId: change.parentId, driveId: change.driveId, siteId: change.siteId ?? siteOfDrive.get(change.driveId) },
                    selection,
                    parents,
                );
                if (verdict === 'out') continue;
                run.presentIds.push(change.fileId);
                if (verdict === 'unknown') {
                    logger.debug(LOG, 'Item scope unknown; not synced until a full enumeration places it');
                    continue;
                }
                if (!hooks.isSupportedFile(change.name ?? '')) {
                    result.skipped++;
                    continue;
                }
                const ok = await ingestFile(admin, connection, provider, change, recordsById, hooks, result, { transport, signal, now }, permissionsDone);
                if (!ok) run.failed = true;
            }
            run.fullListing = page.fullListing && !run.overflow;
        } catch (error) {
            if ((error as { name?: string } | null)?.name === 'AbortError') throw error;
            logger.error(LOG, 'Drive delta not applied', { error: error instanceof Error ? error.message.slice(0, 64) : 'unknown' });
            feedFailed = true;
            run.failed = true;
        }
        if (feedFailed) result.failed++;
    }

    // Full-listing reconciliation (D-09, D-21, D-22): the diff covers the drives whose token-less enumeration finished in
    // this run, and, once every selected drive was listed in full, the synced files of drives no longer selected.
    const fullRuns = runs.filter((run) => run.page && run.fullListing && !run.failed);
    const allFull = resolved && runs.length > 0 && fullRuns.length === runs.length;
    let fullRemovalPaused = false;
    let fullRemovalFailed = false;
    if (fullRuns.length > 0) {
        const fullDrives = new Set(fullRuns.map((run) => run.driveId));
        const readDrives = new Set(runs.map((run) => run.driveId));
        const present = new Set<string>();
        for (const run of fullRuns) {
            for (const id of run.priorIds) present.add(id);
            for (const id of run.presentIds) present.add(id);
        }
        const synced = loadedRecords.filter((record) => SYNCED_STATUSES.includes(record.status ?? 'completed'));
        const considered = synced.filter((record) => {
            const drive = recordDrive(record);
            if (drive === null) return false;
            return fullDrives.has(drive) || (allFull && !readDrives.has(drive));
        });
        const candidates = considered.filter((record) => !present.has(record.file_id));
        const guard = await guardListingRemoval({
            connection,
            orphanFileIds: candidates.map((record) => record.file_id),
            totalRecords: considered.length,
            listedCount: present.size,
            origin: 'sync',
            complete: allFull,
            admin,
        });
        if (guard.paused) {
            fullRemovalPaused = true;
            result.paused = true;
        } else if (candidates.length > 0) {
            candidates.forEach((record) => removedIds.add(record.file_id));
            const removal = await applySourceDeletions(connection, candidates.map((record) => record.file_id), 'reconcile', { admin, records: candidates });
            result.deleted += removal.removed;
            if (removal.failed > 0) fullRemovalFailed = true;
        }
    }

    // Commit (D-21): a drive's link is stored only after its page set applied without a failure; a full listing also
    // needs its guarded removal to have gone through.
    const parentsUpdate: Record<string, Record<string, string | null> | null> = {};
    const enumerationUpdate: Record<string, { present: string[]; overflow: boolean } | null> = {};
    for (const run of runs) {
        const page = run.page;
        if (!page || run.failed) continue;
        if (run.fullListing && (fullRemovalPaused || fullRemovalFailed)) continue;
        try {
            await commitDeltaCursor(admin, { connectionRowId: connection.id, driveId: run.driveId, page });
            result.committedDrives.push(run.driveId);
        } catch (error) {
            logger.warn(LOG, 'Delta link not stored', { error: error instanceof Error ? error.message : 'unknown' });
            continue;
        }
        const stored = storedParents(connection.metadata, run.driveId);
        const folders = folderParentsOnly(run.parents, page, stored);
        parentsUpdate[run.driveId] = Object.keys(folders).length <= MAX_STORED_PARENTS ? folders : null;
        const tokenlessCut = !page.complete && run.tokenlessStart;
        if (tokenlessCut) {
            const ids = Array.from(new Set([...run.priorIds, ...run.presentIds]));
            enumerationUpdate[run.driveId] = { present: ids.length <= MAX_ENUMERATION_IDS ? ids : [], overflow: run.overflow || ids.length > MAX_ENUMERATION_IDS };
        } else {
            enumerationUpdate[run.driveId] = null;
        }
    }
    if (result.committedDrives.length > 0) {
        await writeConnectionState(admin, connection, (metadata) => {
            const parents = { ...asRecord(metadata.source_parents) };
            for (const [drive, value] of Object.entries(parentsUpdate)) {
                if (value === null) delete parents[drive];
                else parents[drive] = value;
            }
            const enumeration = { ...asRecord(metadata.source_enumeration) };
            for (const [drive, value] of Object.entries(enumerationUpdate)) {
                if (value === null) delete enumeration[drive];
                else enumeration[drive] = value;
            }
            return { ...metadata, source_parents: parents, source_enumeration: enumeration };
        });
    }
    if (!signal.aborted) {
        const skip = new Set<string>([...permissionsDone, ...removedIds]);
        await recheckPermissions(admin, connection, provider, loadedRecords, skip, new Set(drives), hooks, result, { transport, signal, now, deadline });
    }
    return result;
}

/**
 * The full listing of what a SharePoint or OneDrive connection selects, for the scheduled reconcile (D-31): a
 * token-less enumeration of every selected drive with a throwaway cursor. It never reads or writes the stored links and
 * ingests nothing. Items whose scope cannot be proven out stay in the listing, so they are never removal candidates.
 */
export async function listSharePointFiles(
    connection: SharePointConnectionRow,
    admin: SupabaseAdmin | null,
    options: SharePointSyncOptions = {},
): Promise<{ fileIds: string[]; complete: boolean }> {
    if (!isSharePointProvider(connection.provider)) return { fileIds: [], complete: false };
    const provider = connection.provider;
    let metadata = connection.metadata;
    if (metadata === undefined && admin) {
        const { data, error } = await admin.from('nango_connections').select('metadata').eq('id', connection.id).single();
        if (error) return { fileIds: [], complete: false };
        metadata = (data as { metadata?: unknown } | null)?.metadata;
    }
    const selection = selectionOf(metadata);
    if (!selection) return { fileIds: [], complete: false };

    const now = options.now ?? Date.now;
    const deadline = now() + (options.deadlineMs ?? DEFAULT_DEADLINE_MS);
    const signal = options.signal ?? new AbortController().signal;
    const transport = options.transport ?? nangoGraphTransport(sharePointIntegrationKey(provider), connection.connection_id);
    const fileIds = new Set<string>();
    let complete = true;
    try {
        const { drives, resolved, siteOfDrive } = await selectedDrives(selection, transport, { deadline, signal, now, sleep: options.sleep });
        if (!resolved) complete = false;
        for (const driveId of drives) {
            const feed = new GraphDeltaFeed({ provider, driveId, transport, now, sleep: options.sleep });
            const page = await feed.read({ connectionId: connection.connection_id, cursor: null, deadline, signal });
            if (!page.complete) complete = false;
            const parents = parentMapOf(page.changes as GraphSourceChange[], undefined, page.rootIds);
            for (const change of page.changes as GraphSourceChange[]) {
                if (change.deleted || change.kind !== 'file') continue;
                const verdict = scopeOf(
                    { fileId: change.fileId, parentId: change.parentId, driveId: change.driveId, siteId: change.siteId ?? siteOfDrive.get(change.driveId) },
                    selection,
                    parents,
                );
                if (verdict !== 'out') fileIds.add(change.fileId);
            }
            if (!complete) break;
        }
    } catch (error) {
        logger.error(LOG, 'Connection listing failed', { error: error instanceof Error ? error.message.slice(0, 64) : 'unknown' });
        complete = false;
    }
    return { fileIds: [...fileIds], complete };
}
